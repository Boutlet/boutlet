import type { ClientLoaderFunctionArgs } from 'react-router';

import type { Network } from '~/common/network';
import {
  evmBalance,
  evmBlockWithTransactions,
  evmCode,
  evmTransaction,
  evmTxReceipt,
} from '~/lib/nodes/ethers/ethers-blocks';
import { withEvmProviderRetry } from '~/lib/nodes/ethers/ethers-retry';

export const evmBlockClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { network, number } = params;
  if (!number) throw new Error('Block number is required');
  const block = withEvmProviderRetry(network as Network, evmBlockWithTransactions, [
    parseInt(number),
  ]);
  return { network: network as Network, block };
};

export const evmTxClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { network, hash } = params;
  if (!hash) throw new Error('Transaction hash is required');
  const tx = withEvmProviderRetry(network as Network, evmTransaction, [hash]);
  const receipt = withEvmProviderRetry(network as Network, evmTxReceipt, [hash]);
  return { network: network as Network, tx, receipt };
};

export const evmAddressClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { network, address } = params;
  if (!address) throw new Error('Address is required');
  // NOTE: 프로미스 사라지는 경우 방지하기 위해 동기적 처리
  const [balance, code] = await Promise.all([
    withEvmProviderRetry(network as Network, evmBalance, [address]),
    withEvmProviderRetry(network as Network, evmCode, [address]),
  ]);
  return { network: network as Network, address, balance, code };
};
