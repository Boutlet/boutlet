import type { Address } from 'viem';
import type { Config, Connector } from 'wagmi';
import { getConnection, getWalletClient } from 'wagmi/actions';

export type OperationWallet = { address: Address; connector: Connector };

/** Reject a stale async preparation rather than signing with a newly selected wallet. */
export function assertOperationWallet(
  config: Config,
  wallet: OperationWallet,
  chainId?: number,
) {
  const current = getConnection(config);
  if (
    current.status !== 'connected' ||
    current.connector?.uid !== wallet.connector.uid ||
    current.address?.toLowerCase() !== wallet.address.toLowerCase() ||
    (chainId !== undefined && current.chainId !== chainId)
  ) {
    throw new Error(
      'Wallet connection changed. Reconnect the expected wallet and try again.',
    );
  }
}

export async function getOperationWalletClient(
  config: Config,
  wallet: OperationWallet,
  chainId: number,
) {
  assertOperationWallet(config, wallet, chainId);
  const client = await getWalletClient(config, {
    connector: wallet.connector,
    account: wallet.address,
    chainId,
  });
  assertOperationWallet(config, wallet, chainId);
  return client;
}

const outstanding = new WeakMap<Config, Promise<unknown>>();

export function hasPendingOperationWalletRequest(config: Config) {
  return outstanding.has(config);
}

/** A wallet RPC cannot be cancelled. Keep its lock until the wallet actually settles. */
export function requestOperationWallet<T>(
  config: Config,
  wallet: OperationWallet,
  beginWalletRequest: () => () => void,
  request: () => Promise<T>,
  chainId?: number,
): Promise<T> {
  if (hasPendingOperationWalletRequest(config)) {
    return Promise.reject(
      new Error(
        'A wallet request is already pending. Confirm or reject it in your wallet.',
      ),
    );
  }
  assertOperationWallet(config, wallet, chainId);
  const finish = beginWalletRequest();
  const task = Promise.resolve()
    .then(() => {
      assertOperationWallet(config, wallet, chainId);
      return request();
    })
    .finally(() => {
      finish();
      if (outstanding.get(config) === task) outstanding.delete(config);
    });
  outstanding.set(config, task);
  return task;
}
