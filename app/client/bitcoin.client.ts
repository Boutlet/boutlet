import type { ClientLoaderFunctionArgs } from 'react-router';

import {
  bitcoinAddressById,
  bitcoinAddressTxs,
  bitcoinAddressUtxos,
  bitcoinBlockByHeight,
  bitcoinRecommendedFee,
  bitcoinTxById,
} from '~/lib/nodes/mempool/mempool-blocks';

export const bitcoinLayoutClientLoader = async () => {
  const recommendedFee = bitcoinRecommendedFee();
  return { recommendedFee };
};

export const bitcoinBlockClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { height } = params;
  if (!height) throw new Error('Block height is required');
  const block = bitcoinBlockByHeight(parseInt(height));
  return { block };
};

export const bitcoinTxClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { id } = params;
  if (!id) throw new Error('Transaction ID is required');
  const tx = bitcoinTxById(id);
  return { tx };
};

export const bitcoinAddressClientLoader = async ({
  params,
}: ClientLoaderFunctionArgs) => {
  const { address } = params;
  if (!address) throw new Error('Address is required');
  const addressInfo = bitcoinAddressById(address);
  const utxos = bitcoinAddressUtxos(address);
  const txs = bitcoinAddressTxs(address);
  return { addressInfo, utxos, txs };
};
