import { base, type Chain, mainnet } from 'wagmi/chains';

import { Network } from '~/common/network';

export const networkToChain: { [key in Network]?: Chain } = {
  [Network.ETHEREUM]: mainnet,
  [Network.BASE]: base,
} as const;
