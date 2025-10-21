import type { Mempool } from '@mempool/mempool.js/lib/interfaces/bitcoin/mempool';

import { mempool } from './mempool';

const { bitcoin } = mempool;

export const bitcoinMempool = async () => {
  const mempoolData = (await bitcoin.mempool.getMempool()) as unknown as Mempool;
  return mempoolData;
};

export const bitcoinLatestBlockHeight = async (skip: number = 0) => {
  const blocksTipHeight = await bitcoin.blocks.getBlocksTipHeight();
  return blocksTipHeight - skip;
};

export const bitcoinBlocks = async (startHeight: number) => {
  const blocks = await bitcoin.blocks.getBlocks({ start_height: startHeight });
  return blocks;
};

export const bitcoinLatestBlocks = async () => {
  const latestHeight = await bitcoinLatestBlockHeight();
  const blocks = await bitcoinBlocks(latestHeight);
  return blocks;
};
