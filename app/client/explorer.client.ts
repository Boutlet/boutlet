import { getBtcLatestBlocks } from '~/lib/nodes/mempool/mempool-blocks';

export const exploreClientLoader = async () => {
  const tip = await getBtcLatestBlocks();
  return { tip };
};
