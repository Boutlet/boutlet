import type { LoaderFunctionArgs } from 'react-router';

import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type CollectionActivityListLoader,
  collectionActivityListLoaderSchema,
  type CollectionListLoader,
  collectionListLoaderSchema,
  type CollectionPageLoader,
  collectionPageLoaderSchema,
} from '~/.server/schemas/collections';
import { OrderBy } from '~/common/constants';
import { randomInt } from '~/lib/utils';
import {
  fetchCollectionActivitiesList,
  fetchCollectionsList,
} from '~/lib/warehouse/warehouse-collectibles';

export const collectionsPageLoader = async ({ request }) => {
  const t = await localize(request, 'collections');
  const { collection: collectionId } = validateSearchParams<CollectionPageLoader>(
    request,
    collectionPageLoaderSchema,
  );
  const trendingCollections = fetchCollectionsList({
    orderBy: OrderBy.TRENDING,
    limit: 60,
  });
  const collections = await fetchCollectionsList({
    orderBy: OrderBy.TRENDING,
    limit: 10,
    ...(collectionId && { ids: [collectionId] }),
  });
  const collection = collectionId
    ? collections.items[0]
    : collections.items[randomInt(0, collections.items.length - 1)];
  if (!collection) throw new NotFoundException('Collection not found');
  return {
    t,
    collection,
    trendingCollections,
  };
};

export const collectionListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { cursor, orderBy, limit, timeframe, keyword, networks, categories } =
      validateSearchParams<CollectionListLoader>(request, collectionListLoaderSchema);
    return fetchCollectionsList({
      cursor,
      orderBy,
      limit,
      timeframe,
      keyword,
      networks,
      categories,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const collectionLoader = async ({ params }) => {
  try {
    const { id } = params;
    if (!id) throw new InvalidException('Collection ID is required');
    const collection = await fetchCollectionsList({
      ids: [id],
    });
    if (!collection.items.length) throw new NotFoundException('Collection not found');
    return collection.items[0];
  } catch (error) {
    return handleServerError(error);
  }
};

export const collectionActivityListLoader = async ({ request }) => {
  try {
    const { cursor, orderBy, limit, collection, itemId } =
      validateSearchParams<CollectionActivityListLoader>(
        request,
        collectionActivityListLoaderSchema,
      );
    console.log('collection', collection);
    return fetchCollectionActivitiesList({
      orderBy,
      limit: limit ?? 15,
      collectionId: collection,
      itemId,
      cursor,
    });
  } catch (error) {
    return handleServerError(error);
  }
};
