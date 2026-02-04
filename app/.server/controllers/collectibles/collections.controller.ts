import type { LoaderFunctionArgs } from 'react-router';

import CollectionModel from '~/.server/db/mongoose/models/collection';
import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import type { CollectionsJson } from '~/.server/locales/types';
import {
  type CollectionActivityListLoader,
  collectionActivityListLoaderSchema,
  type CollectionListLoader,
  collectionListLoaderSchema,
  type CollectionPageLoader,
  collectionPageLoaderSchema,
} from '~/.server/schemas/collections';
import { searchCollectionActivities } from '~/.server/services/collectibles/collection-activity.service';
import { searchCollections } from '~/.server/services/collectibles/collections.service';
import { OrderBy } from '~/common/constants';
import { randomInt } from '~/lib/utils';

const DEFAULT_LIMIT = 15;

export const collectionsPageLoader = async ({ request }) => {
  const t = await localize<CollectionsJson>(request, 'collections');
  const { collection: collectionId } = validateSearchParams<CollectionPageLoader>(
    request,
    collectionPageLoaderSchema,
  );
  const trendingCollections = searchCollections({
    orderBy: OrderBy.TRENDING,
    limit: 60,
  });
  const collection = collectionId
    ? await CollectionModel().findById(collectionId).lean()
    : await CollectionModel()
        .findOne({ visibility: true })
        .sort({ trendedAt: -1, trendingScore: -1, _id: 1 })
        .skip(randomInt(0, 40))
        .lean();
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
    return searchCollections({
      orderBy,
      limit: limit ?? DEFAULT_LIMIT,
      timeframe,
      keyword,
      categories,
      networks,
      cursor,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const collectionLoader = async ({ params }) => {
  try {
    const { id } = params;
    if (!id) throw new InvalidException('Collection ID is required');
    return CollectionModel().findById(id).lean();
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
    return searchCollectionActivities({
      orderBy,
      limit: limit ?? DEFAULT_LIMIT,
      collection,
      itemId,
      cursor,
    });
  } catch (error) {
    return handleServerError(error);
  }
};
