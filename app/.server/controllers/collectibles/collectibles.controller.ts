import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import type { DiscoverJson } from '~/.server/locales/types';
import {
  type CollectiblesLoader,
  collectiblesLoaderSchema,
  type DiscoverLoader,
  discoverLoaderSchema,
} from '~/.server/schemas/collectibles';
import {
  findCollectibleById,
  searchCollectibles,
} from '~/.server/services/collectibles/collectibles.service';
import {
  findCollectionsByIds,
  searchCollections,
} from '~/.server/services/collectibles/collections.service';
import { OrderBy } from '~/common/constants';
import { formatQuery } from '~/lib/utils';

const DEFAULT_LIMIT = 30;

export const discoverLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<DiscoverJson>(request, 'discover');
  const {
    orderBy,
    limit,
    keyword,
    networks,
    categories,
    collections,
    collectionName,
    details,
  } = validateSearchParams<DiscoverLoader>(request, discoverLoaderSchema);
  if (!orderBy) {
    return redirect('/collectibles/discover?orderBy=trending');
  }
  if (collectionName) {
    const searchedCollections = await searchCollections({ keyword: collectionName });
    if (searchedCollections && searchedCollections.items.length > 0) {
      const collectionIds = searchedCollections.items.map((item) => item._id.toString());
      return redirect(
        `/collectibles/discover?${formatQuery({
          ...(orderBy && { orderBy }),
          ...(limit && { limit }),
          ...(keyword && { keyword }),
          ...(networks && { networks }),
          ...(categories && { categories }),
          collections: [...(collections ? collections : []), ...collectionIds],
        })}`,
      );
    }
  }
  const collectibles = searchCollectibles({
    orderBy,
    limit: limit ?? DEFAULT_LIMIT,
    keyword,
    networks,
    categories,
    collections,
    withCollection: true,
  });
  const trendingCollections = searchCollections({
    orderBy: OrderBy.TRENDING,
    limit: 15,
  });
  const selectedCollections: ReturnType<typeof findCollectionsByIds> = new Promise(
    // eslint-disable-next-line no-async-promise-executor
    async (resolve) => {
      if (collections && collections.length > 0) {
        resolve(await findCollectionsByIds(collections));
      } else {
        resolve([]);
      }
    },
  );
  const itemDetails = details ? await findCollectibleById(details, true) : null;
  if (details && !itemDetails) {
    return redirect('/collectibles/discover?orderBy=trending');
  }
  return {
    t,
    collectibles,
    trendingCollections,
    selectedCollections,
    details: itemDetails,
  };
};

export const collectiblesLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { cursor, orderBy, limit, keyword, networks, categories, collections } =
      validateSearchParams<CollectiblesLoader>(request, collectiblesLoaderSchema);
    return searchCollectibles({
      orderBy,
      limit: limit ?? DEFAULT_LIMIT,
      keyword,
      networks,
      categories,
      collections,
      cursor,
      withCollection: true,
    });
  } catch (error) {
    return handleServerError(error);
  }
};
