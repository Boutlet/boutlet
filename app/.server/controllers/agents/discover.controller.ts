import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import type { CryptoJson } from '~/.server/locales/types';
import {
  type AgentsDiscoverPageLoaderSchema,
  agentsDiscoverPageLoaderSchema,
} from '~/.server/schemas/agents';
import { searchListings } from '~/.server/services/store/listings.service';

export const AgentsDiscoverPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<CryptoJson>(request, 'crypto');
  const { orderBy } = validateSearchParams<AgentsDiscoverPageLoaderSchema>(
    request,
    agentsDiscoverPageLoaderSchema,
  );
  return {
    t,
    listings: searchListings({
      orderBy,
    }),
  };
};
