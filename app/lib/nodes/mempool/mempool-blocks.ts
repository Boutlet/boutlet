import { mempool } from './mempool-util';

const { bitcoin } = mempool;

export const getBtcLatestBlocks = async () => {
  const blocksTipHeight = await bitcoin.blocks.getBlocksTipHeight();
  return blocksTipHeight;
};
