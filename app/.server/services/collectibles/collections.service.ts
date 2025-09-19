import CollectionModel, {
  type Collection,
} from '~/.server/db/mongoose/models/collection';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { OrderBy, Timeframe } from '~/common/constants';
import type { Network } from '~/common/network';
import type { Lean } from '~/common/types';

interface SearchCollectionsArgs {
  timeframe?: Timeframe;
  orderBy?: OrderBy;
  limit?: number;
  keyword?: string;
  networks?: Network[];
  categories?: string[];
  visibility?: boolean;
  cursor?: string | null;
}

export const searchCollections = async ({
  timeframe,
  orderBy,
  limit,
  keyword,
  networks,
  categories,
  visibility = true,
  cursor,
}: SearchCollectionsArgs) => {
  const sort = (() => {
    if (orderBy === OrderBy.TRENDING) {
      return ['trendedAt:desc', 'trendingScore:desc', 'id:asc'];
    }
    if (orderBy === OrderBy.FLOOR_PRICE) {
      return ['floorPriceUsd:desc', 'id:asc'];
    }
    switch (timeframe) {
      case Timeframe.ONE_DAY: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return ['volume24hUsd:desc', 'id:asc'];
          case OrderBy.SALES:
            return ['sales24h:desc', 'id:asc'];
        }
      }
      case Timeframe.SEVEN_DAYS: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return ['volume7dUsd:desc', 'id:asc'];
          case OrderBy.SALES:
            return ['sales7d:desc', 'id:asc'];
        }
      }
      case Timeframe.THIRTY_DAYS: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return ['volume30dUsd:desc', 'id:asc'];
          case OrderBy.SALES:
            return ['sales30d:desc', 'id:asc'];
        }
      }
    }
    return ['id:asc'];
  })();

  const filter = (() => {
    const filters: string[] = [];
    if (typeof visibility !== 'undefined') {
      filters.push(`visibility = ${visibility}`);
    }
    if (networks && networks.length > 0) {
      filters.push(`networks IN [${networks.map((n) => `"${n}"`).join(', ')}]`);
    }
    if (categories && categories.length > 0) {
      filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
    }
    return filters;
  })();

  const attributesToRetrieve = (() => {
    switch (orderBy) {
      case OrderBy.TRENDING:
        return ['_id', 'id', 'networks', 'trendingScore', 'trendedAt', 'categories'];
      case OrderBy.FLOOR_PRICE:
        return ['_id', 'id', 'networks', 'floorPriceUsd', 'categories'];
      case OrderBy.VOLUME:
      case OrderBy.SALES:
        return [
          '_id',
          'id',
          'networks',
          'volume24hUsd',
          'sales24h',
          'volume7dUsd',
          'sales7d',
          'volume30dUsd',
          'sales30d',
          'categories',
        ];
    }
  })();

  const searchResult = await search(MeiliIndex.COLLECTIONS, {
    query: keyword,
    sort,
    filter,
    limit,
    cursor,
    attributesToRetrieve,
  });

  const mongoSort = (() => {
    if (orderBy === OrderBy.TRENDING) {
      return { trendedAt: -1, trendingScore: -1, _id: 1 };
    }
    if (orderBy === OrderBy.FLOOR_PRICE) {
      return { 'stats.floorPriceUsd': -1, _id: 1 };
    }
    switch (timeframe) {
      case Timeframe.ONE_DAY: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return { 'stats.volume24hUsd': -1, _id: 1 };
          case OrderBy.SALES:
            return { 'stats.sales24h': -1, _id: 1 };
        }
      }
      case Timeframe.SEVEN_DAYS: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return { 'stats.volume7dUsd': -1, _id: 1 };
          case OrderBy.SALES:
            return { 'stats.sales7d': -1, _id: 1 };
        }
      }
      case Timeframe.THIRTY_DAYS: {
        switch (orderBy) {
          case OrderBy.VOLUME:
            return { 'stats.volume30dUsd': -1, _id: 1 };
          case OrderBy.SALES:
            return { 'stats.sales30d': -1, _id: 1 };
        }
      }
    }
    return { _id: 1 };
  })();

  const result = await CollectionModel()
    .find({
      _id: { $in: searchResult.items.map((item) => item._id) },
    })
    .sort(mongoSort as any)
    .lean<Lean<Collection[]>>();

  return {
    items: result,
    cursor: searchResult.cursor,
  };
};

export const findCollectionsByIds = async (ids: string[]) => {
  return CollectionModel()
    .find({
      _id: { $in: ids.map((id) => id.toString()) },
    })
    .lean<Lean<Collection[]>>();
};
