import type { LoaderFunctionArgs } from 'react-router';

import { Network } from '~/common/network';

import { localize } from '../lib/localization';
import { validateSearchParams } from '../lib/utils';
import type { ExplorerJson } from '../locales/types';
import { type OnchainLoader, onchainLoaderSchema } from '../schemas/onchain';
import { findBitcoinLatestBlocks } from '../services/onchain/bitcoin.service';
import { findEvmLatestBlocks } from '../services/onchain/evm.service';

export const explorerLoader = async ({ request }: LoaderFunctionArgs) => {
  const bitcoinBlocks = findBitcoinLatestBlocks();
  const ethereumBlocks = findEvmLatestBlocks(Network.ETHEREUM);
  const baseBlocks = findEvmLatestBlocks(Network.BASE);
  const t = await localize<ExplorerJson>(request, 'explorer');
  return { t, bitcoinBlocks, ethereumBlocks, baseBlocks };
};

export const onchainLoader = async ({ request }: LoaderFunctionArgs) => {
  const { keyword } = validateSearchParams<OnchainLoader>(request, onchainLoaderSchema);
  return { keyword };
};
