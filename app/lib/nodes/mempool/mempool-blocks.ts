import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';
import type { Tx } from '@mempool/mempool.js/lib/interfaces/bitcoin/transactions';

import { fetchJson } from '~/lib/utils';

import { mempool } from './mempool';
import type {
  MempoolDifficulty,
  MempoolDifficultyAdjustment,
} from './types/mempool-diffculty';
import type { MempoolHashrate } from './types/mempool-hash-rate';

const { bitcoin } = mempool;

const MEMPOOL_API_URL = 'https://mempool.space/api/v1';

export const bitcoinMempool = async () => {
  const mempoolData = (await bitcoin.mempool.getMempool()) as unknown as Mempool;
  return mempoolData;
};

export const bitcoinRecommendedFee = async () => {
  const fee = await bitcoin.fees.getFeesRecommended();
  return fee;
};

export const bitcoinHashrate = async (interval: string = '3d') => {
  const hashrate = await fetchJson<MempoolHashrate>(
    `${MEMPOOL_API_URL}/mining/hashrate/${interval}`,
  );
  return hashrate;
};

export const bitcoinDifficulty = async (interval: string = '6m') => {
  const difficulty = await fetchJson<MempoolDifficulty>(
    `${MEMPOOL_API_URL}/mining/difficulty-adjustments/${interval}`,
  );
  return difficulty;
};

export const bitcoinDifficultyAdjustment = async () => {
  const difficulty = await fetchJson<MempoolDifficultyAdjustment>(
    `${MEMPOOL_API_URL}/difficulty-adjustment`,
  );
  return difficulty;
};

export const bitcoinLatestBlockHeight = async (skip: number = 0) => {
  const blocksTipHeight = await bitcoin.blocks.getBlocksTipHeight();
  return blocksTipHeight - skip;
};

export const bitcoinBlocks = async (startHeight?: number) => {
  const blocks = await bitcoin.blocks.getBlocks({
    ...(startHeight && { start_height: startHeight }),
  });
  return blocks;
};

export const bitcoinLatestBlocks = async () => {
  const latestHeight = await bitcoinLatestBlockHeight();
  const blocks = await bitcoinBlocks(latestHeight);
  return blocks;
};

export const bitcoinBlockByHash = async (hash: string) => {
  const block = await bitcoin.blocks.getBlock({ hash });
  return block;
};

export const bitcoinBlockByHeight = async (height: number) => {
  const blocks = await bitcoin.blocks.getBlocks({ start_height: height });
  return blocks[0];
};

export const bitcoinBlockTxs = async (hash: string, startIndex?: number) => {
  const txs = await bitcoin.blocks.getBlockTxs({
    hash,
    ...(startIndex && { start_index: startIndex }),
  });
  return txs as unknown as Tx[];
};

export const bitcoinTxById = async (txid: string) => {
  const tx = await bitcoin.transactions.getTx({ txid });
  return tx;
};

export const bitcoinAddressById = async (address: string) => {
  const addressData = await bitcoin.addresses.getAddress({ address });
  return addressData;
};

export const bitcoinAddressTxs = async (address: string, afterTxid?: string) => {
  const txs = await bitcoin.addresses.getAddressTxs({
    address,
    ...(afterTxid && { after_txid: afterTxid }),
  });
  return txs;
};

export const bitcoinAddressUtxos = async (address: string) => {
  const utxos = await bitcoin.addresses.getAddressTxsUtxo({ address });
  return utxos;
};
