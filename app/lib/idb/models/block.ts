import type { Network } from '~/common/network';

export interface Block {
  network: Network;
  type: 'bitcoin' | 'evm' | 'solana';
  hash: string;
  number: number; // height
  timestamp: number;
  transactionsCount: number;
}
