import type { ClientLoaderFunctionArgs } from 'react-router';

import type { Network } from '~/common/network';
import { evmProvider, evmProviderFromPools } from '~/lib/nodes/ethers/ethers';
import { evmGetBlock } from '~/lib/nodes/ethers/ethers-blocks';

export const evmBlockClientLoader = async ({ params }: ClientLoaderFunctionArgs) => {
  const { network, number } = params;
  if (!number) throw new Error('Block number is required');
  const provider = await evmProviderFromPools(network as Network);
  const block = evmGetBlock(provider, parseInt(number)).catch((error) => {
    console.error(error);
    console.info('Retrying with default provider...');
    const privateProvider = evmProvider(network as Network);
    return evmGetBlock(privateProvider, parseInt(number));
  });
  return { block };
};
