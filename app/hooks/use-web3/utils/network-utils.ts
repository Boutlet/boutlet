import type { Chain } from 'viem';

import { SUPPORTED_X402_CHAINS } from '../constants/supported-chains';

function parseEip155ChainId(network: string): number {
  // "eip155:8453" -> 8453
  const [namespace, reference] = network.split(':');
  if (namespace !== 'eip155' || !reference) {
    throw new Error(`Unsupported network format: ${network}`);
  }

  const chainId = Number(reference);
  if (!Number.isFinite(chainId)) {
    throw new Error(`Invalid chain id in network: ${network}`);
  }

  return chainId;
}

export function getChainByEip155(eip155: string): Chain {
  const chainId = parseEip155ChainId(eip155);
  const chain = SUPPORTED_X402_CHAINS[chainId];
  if (!chain) {
    throw new Error(`Unsupported x402 EVM chain: ${eip155}`);
  }
  return chain;
}
