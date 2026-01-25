import { base, type Chain, mainnet } from 'wagmi/chains';

import { Network } from '~/common/network';

export const networkToChain: { [key: string]: Chain } = {
  [Network.ETHEREUM]: mainnet,
  [Network.BASE]: base,
} as const;

export const networkToEip155 = (network: string) => {
  const chain = networkToChain[network];
  if (!chain) return null;
  return `eip155:${chain.id}`;
};
