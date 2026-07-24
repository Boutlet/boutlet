import type { Chain } from 'viem';
import { giwaSepolia } from 'wagmi/chains';

export const SUPPORTED_X402_CHAINS: Record<number, Chain> = {
  [giwaSepolia.id]: giwaSepolia,
  // [base.id]: base,
  // [mainnet.id]: mainnet,
  // [optimism.id]: optimism,
  // [arbitrum.id]: arbitrum,
  // [polygon.id]: polygon,
};
