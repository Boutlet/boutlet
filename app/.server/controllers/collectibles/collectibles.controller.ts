import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type CollectiblesLoader,
  collectiblesLoaderSchema,
  type DiscoverLoader,
  discoverLoaderSchema,
} from '~/.server/schemas/collectibles';
import { OrderBy } from '~/common/constants';
import { formatQuery } from '~/lib/utils';
import {
  fetchCollectible,
  fetchCollectiblesList,
  fetchCollectionsList,
} from '~/lib/warehouse/warehouse-collectibles';

const DEFAULT_LIMIT = 30;

export const discoverLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'discover');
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
    const searchedCollections = await fetchCollectionsList({
      keyword: collectionName,
    });
    if (searchedCollections && searchedCollections.items.length > 0) {
      const collectionIds = searchedCollections.items.map((item) => item.id.toString());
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
  const collectibles = fetchCollectiblesList({
    orderBy,
    limit: limit ?? DEFAULT_LIMIT,
    keyword,
    networks,
    categories,
    collections,
  });
  const trendingCollections = fetchCollectionsList({
    orderBy: OrderBy.TRENDING,
    limit: 15,
  });
  const selectedCollections: Promise<
    Awaited<ReturnType<typeof fetchCollectionsList>>['items']
  > = new Promise(
    // eslint-disable-next-line no-async-promise-executor
    async (resolve) => {
      if (collections && collections.length > 0) {
        resolve(
          (
            await fetchCollectionsList({
              ids: collections,
            })
          ).items,
        );
      } else {
        resolve([]);
      }
    },
  );
  const itemDetails = details ? await fetchCollectible(details) : null;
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
    return fetchCollectiblesList({
      orderBy,
      limit: limit ?? DEFAULT_LIMIT,
      keyword,
      networks,
      categories,
      collections,
      cursor,
    });
  } catch (error) {
    return handleServerError(error);
  }
};
