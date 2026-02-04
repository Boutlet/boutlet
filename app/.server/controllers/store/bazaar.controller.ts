import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import type { CryptoJson } from '~/.server/locales/types';
import { type BazaarLoaderSchema, bazaarLoaderSchema } from '~/.server/schemas/store';
import { userIdFromSession } from '~/.server/services/session.service';
import { searchListings } from '~/.server/services/store/listings.service';

const DEFAULT_LIMIT = 20;

export const bazaarPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<CryptoJson>(request, 'crypto');
  const { cursor, orderBy, limit, keyword } = validateSearchParams<BazaarLoaderSchema>(
    request,
    bazaarLoaderSchema,
  );
  const userId = await userIdFromSession(request);
  return {
    t,
    listings: searchListings({
      cursor,
      orderBy,
      limit: limit || DEFAULT_LIMIT,
      keyword,
      userId,
    }),
  };
};
