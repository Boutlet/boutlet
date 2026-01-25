import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import type { CryptoJson } from '~/.server/locales/types';
import { type BazaarLoaderSchema, bazaarLoaderSchema } from '~/.server/schemas/store';
import { searchListings } from '~/.server/services/store/listings.service';

const DEFAULT_LIMIT = 20;

export const bazaarLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<CryptoJson>(request, 'crypto');
  const { cursor, orderBy, limit, keyword } = validateSearchParams<BazaarLoaderSchema>(
    request,
    bazaarLoaderSchema,
  );
  return {
    t,
    listings: searchListings({
      cursor,
      orderBy,
      limit: limit || DEFAULT_LIMIT,
      keyword,
    }),
  };
};
