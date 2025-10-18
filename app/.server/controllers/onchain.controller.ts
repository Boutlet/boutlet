import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '../lib/localization';
import { validateSearchParams } from '../lib/utils';
import type { ExplorerJson } from '../locales/types';
import { type OnchainLoader, onchainLoaderSchema } from '../schemas/onchain';

export const explorerLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<ExplorerJson>(request, 'explorer');
  return { t };
};

export const onchainLoader = async ({ request }: LoaderFunctionArgs) => {
  const { keyword } = validateSearchParams<OnchainLoader>(request, onchainLoaderSchema);
  return { keyword };
};
