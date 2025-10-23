import type { loader } from '../explorer/explorer';
import type { useExplorerBoard } from '../explorer/hooks/use-explorer-board';

export type ClientBitcoinBlock = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinBlocks']
>['items'][number];

export type ClientEvmBlock = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['ethereumBlocks']
>['items'][number];

export type ClientBitcoinMempool = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinMempool']
>;

export type ClientBitcoinFee = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinFee']
>;

export type ClientBitcoinHashrates = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinHashrates']
>;

export type ClientBitcoinDifficulty = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinDifficulty']
>;

export type ClientEvmMempoolStatus = { pending: string; queued: string };

export type ClientEthereumApr = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['ethereumApr']
>;

export type EstimatedNextBitcoinBlock = ReturnType<
  typeof useExplorerBoard
>['estimatedNextBitcoinBlock'];
