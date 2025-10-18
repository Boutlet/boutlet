import { Network } from '~/common/network';
import { evmProvider } from '~/lib/nodes/ethers/ethers';
import { evmLatestBlocks } from '~/lib/nodes/ethers/ethers-blocks';
import { bitcoinLatestBlocks } from '~/lib/nodes/mempool/mempool-blocks';

export const exploreClientLoader = async () => {
  const bitcoinBlocks = bitcoinLatestBlocks();
  const ethereumBlocks = evmLatestBlocks(evmProvider(Network.ETHEREUM));
  const baseBlocks = evmLatestBlocks(evmProvider(Network.BASE));
  return { bitcoinBlocks, ethereumBlocks, baseBlocks };
};
