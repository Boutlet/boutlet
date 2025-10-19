import type { loader } from '../explorer/explorer';

export type ClientBitcoinBlock = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['bitcoinBlocks']
>['items'][number];

export type ClientEvmBlock = Awaited<
  Exclude<Awaited<ReturnType<typeof loader>>, Response>['ethereumBlocks']
>['items'][number];
