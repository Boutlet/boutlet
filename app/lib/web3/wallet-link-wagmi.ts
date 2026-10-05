import type { Config } from 'wagmi';
import { connect, getConnection, signTypedData, watchConnection } from 'wagmi/actions';
import { injected } from 'wagmi/connectors';

import type { WalletChallengeResponse } from '~/hooks/use-web3/types/link-wallet.types';
import { WalletLinkError } from '~/hooks/use-web3/types/link-wallet.types';

import type { WalletLinkConnection } from './wallet-link-controller';

export function walletLinkConnection(config: Config): WalletLinkConnection | null {
  const current = getConnection(config);
  if (
    current.status !== 'connected' ||
    !current.address ||
    !current.connector ||
    !Number.isSafeInteger(current.chainId) ||
    current.chainId < 0
  )
    return null;
  return {
    address: current.address,
    chainId: current.chainId,
    connectorUid: current.connector.uid,
  };
}

async function confirmedConnection(config: Config): Promise<WalletLinkConnection | null> {
  const current = getConnection(config);
  const initial = walletLinkConnection(config);
  if (!initial || !current.connector) return null;
  const provider = (await current.connector.getProvider()) as
    | { isMetaMask?: boolean }
    | undefined;
  const connection = walletLinkConnection(config);
  if (
    !connection ||
    connection.connectorUid !== initial.connectorUid ||
    connection.address.toLowerCase() !== initial.address.toLowerCase() ||
    connection.chainId !== initial.chainId
  )
    throw new WalletLinkError('ACCOUNT_MISMATCH', '');
  if (
    provider?.isMetaMask === true ||
    ['io.metamask', 'metaMask', 'metaMaskSDK'].includes(current.connector.id)
  )
    return { ...connection, walletProvider: 'metamask' };
  return connection;
}

const outstanding = new WeakMap<Config, Promise<unknown>>();
function requestWallet<T>(config: Config, request: () => Promise<T>): Promise<T> {
  if (outstanding.has(config))
    return Promise.reject(new WalletLinkError('REQUEST_PENDING', ''));
  const task = Promise.resolve()
    .then(request)
    .finally(() => {
      if (outstanding.get(config) === task) outstanding.delete(config);
    });
  outstanding.set(config, task);
  return task;
}

export function createWalletLinkWagmiAdapter(
  config: Config,
  options?: {
    ensureConnection: () => Promise<unknown>;
    beginWalletRequest: () => () => void;
  },
) {
  return {
    getConnection: () => walletLinkConnection(config),
    watchConnection: (onChange: () => void) => watchConnection(config, { onChange }),
    async connect(): Promise<WalletLinkConnection> {
      if (outstanding.has(config)) throw new WalletLinkError('REQUEST_PENDING', '');
      // React callers validate restored sessions through the shared selection flow too.
      if (options) {
        try {
          await options.ensureConnection();
        } catch (cause) {
          const code =
            cause && typeof cause === 'object' && 'code' in cause ? cause.code : null;
          if (code === 'CANCELLED' || code === 'REQUEST_PENDING')
            throw new WalletLinkError(code, '');
          throw cause;
        }
        const connection = await confirmedConnection(config);
        if (!connection) throw new Error('Wallet connection changed');
        return connection;
      }
      const existing = await confirmedConnection(config);
      if (existing) return existing;
      // Non-React callers keep the discovered/targeted injected fallback.
      const connector =
        config.connectors.find(
          (item) => item.id === 'io.metamask' || item.id === 'metaMask',
        ) ?? injected({ target: 'metaMask' });
      const connected = await requestWallet(config, () => connect(config, { connector }));
      const connection = await confirmedConnection(config);
      if (
        !connection ||
        connection.address.toLowerCase() !== connected.accounts[0]?.toLowerCase() ||
        connection.chainId !== connected.chainId
      )
        throw new Error('Wallet connection changed');
      return connection;
    },
    sign(connection: WalletLinkConnection, data: WalletChallengeResponse) {
      const check = () => {
        const current = getConnection(config);
        if (
          current.status !== 'connected' ||
          current.connector?.uid !== connection.connectorUid ||
          current.address?.toLowerCase() !== connection.address.toLowerCase() ||
          current.chainId !== connection.chainId
        )
          throw new WalletLinkError('ACCOUNT_MISMATCH', 'Wallet connection changed');
        return current;
      };
      check();
      return requestWallet(config, async () => {
        const current = check();
        const finish = options?.beginWalletRequest() ?? (() => {});
        try {
          return await signTypedData(config, {
            ...data,
            account: connection.address,
            connector: current.connector,
          });
        } finally {
          finish();
        }
      });
    },
  };
}
