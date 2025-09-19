import { validateSearchParams } from '../lib/utils';
import {
  type CollectionListLoader,
  collectionListLoaderSchema,
} from '../schemas/collections';
import { searchCollections } from '../services/collectibles/collections.service';

const DEFAULT_LIMIT = 30;

export const rankingsPageLoader = async () => {
  const collections = searchCollections({
    limit: DEFAULT_LIMIT,
  });

  return {
    collections,
  };
};

export const rankingsLoader = async ({ request }) => {
  const { cursor, orderBy, limit, timeframe, keyword, categories } =
    validateSearchParams<CollectionListLoader>(request, collectionListLoaderSchema);
  return searchCollections({
    orderBy,
    limit: limit ?? DEFAULT_LIMIT,
    timeframe,
    keyword,
    categories,
    cursor,
  });
};
