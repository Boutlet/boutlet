import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '../lib/localization';
import { validateSearchParams } from '../lib/utils';
import type { ExplorerJson } from '../locales/types';
import { type OnchainLoader, onchainLoaderSchema } from '../schemas/onchain';
import { getBqEthereumLastBlock } from '../services/big-query/ethereum-query.service';

export const explorerLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<ExplorerJson>(request, 'explorer');

  // test
  const lastBlock = await getBqEthereumLastBlock();
  console.log('lastBlock', lastBlock);
  // test

  return { t };
};

export const onchainLoader = async ({ request }: LoaderFunctionArgs) => {
  const { keyword } = validateSearchParams<OnchainLoader>(request, onchainLoaderSchema);
  return { keyword };
};
