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

async function confirmedMetaMaskConnection(
  config: Config,
): Promise<WalletLinkConnection | null> {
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
  return null;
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

export function createWalletLinkWagmiAdapter(config: Config) {
  return {
    getConnection: () => walletLinkConnection(config),
    watchConnection: (onChange: () => void) => watchConnection(config, { onChange }),
    async connect(): Promise<WalletLinkConnection> {
      if (outstanding.has(config)) throw new WalletLinkError('REQUEST_PENDING', '');
      const existing = await confirmedMetaMaskConnection(config);
      if (existing) return existing;
      // Prefer the discovered EIP-6963 provider. The targeted injected fallback
      // avoids accidentally selecting another extension or importing the SDK.
      const connector =
        config.connectors.find(
          (item) => item.id === 'io.metamask' || item.id === 'metaMask',
        ) ?? injected({ target: 'metaMask' });
      const connected = await requestWallet(config, () => connect(config, { connector }));
      const connection = await confirmedMetaMaskConnection(config);
      if (
        !connection ||
        connection.address.toLowerCase() !== connected.accounts[0]?.toLowerCase() ||
        connection.chainId !== connected.chainId
      )
        throw new Error('Wallet connection changed');
      return connection;
    },
    sign(connection: WalletLinkConnection, data: WalletChallengeResponse) {
      const current = getConnection(config);
      if (current.connector?.uid !== connection.connectorUid)
        throw new Error('Wallet connection changed');
      return requestWallet(config, () =>
        signTypedData(config, {
          ...data,
          account: connection.address,
          connector: current.connector,
        }),
      );
    },
  };
}
