import type { ObjectId } from 'mongoose';

import CollectibleModel, {
  type Collectible,
} from '~/.server/db/mongoose/models/collectible';
import CollectionModel from '~/.server/db/mongoose/models/collection';
import { searchMongoose } from '~/.server/db/mongoose/search';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import type { Lean } from '~/common/types';

interface SearchCollectiblesArgs {
  orderBy?: OrderBy;
  limit?: number;
  keyword?: string;
  networks?: Network[];
  categories?: string[];
  collections?: string[];
  cursor?: string | null;
  withCollection?: boolean;
}

export const searchCollectibles = async ({
  orderBy,
  limit,
  keyword,
  networks,
  categories,
  collections,
  cursor,
  withCollection,
}: SearchCollectiblesArgs) => {
  // 필터, 검색 키워드 없는 트렌딩 정렬의 경우 mongoose로 다이렉트 조회
  if (
    orderBy === OrderBy.TRENDING &&
    !keyword &&
    !networks &&
    !categories &&
    !collections
  ) {
    const result = await searchMongoose(CollectibleModel(), {
      sort: { trendedAt: -1, trendingScore: -1, _id: 1 },
      limit,
      cursor,
    });
    if (withCollection) {
      await CollectibleModel().populate(result.items, {
        path: 'collection',
        model: CollectionModel(),
        select: '_id name avatar links',
        options: { lean: true },
      });
    }
    return {
      items: result.items,
      cursor: result.cursor,
    };
  }

  const sort = (() => {
    switch (orderBy) {
      case OrderBy.TRENDING:
        return ['trendedAt:desc', 'trendingScore:desc', 'id:asc'];
      case OrderBy.HIGHEST_PRICE:
        return ['bestListPriceUsd:desc', 'id:asc'];
      case OrderBy.LOWEST_PRICE:
        return ['bestListPriceUsd:asc', 'id:asc'];
      default:
        return ['id:asc'];
    }
  })();

  const filter = (() => {
    const filters: string[] = [];
    switch (orderBy) {
      case OrderBy.HIGHEST_PRICE:
      case OrderBy.LOWEST_PRICE:
        filters.push('bestListPriceUsd > 0');
        break;
      default:
        break;
    }
    if (networks && networks.length > 0) {
      filters.push(`network IN [${networks.map((n) => `"${n}"`).join(', ')}]`);
    }
    if (
      categories &&
      categories.length > 0 &&
      (!collections || collections.length === 0)
    ) {
      filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
    }
    if (collections && collections.length > 0) {
      filters.push(`collection IN [${collections.map((c) => `"${c}"`).join(', ')}]`);
    }
    return filters;
  })();

  const attributesToRetrieve = (() => {
    switch (orderBy) {
      case OrderBy.TRENDING:
        return [
          '_id',
          'id',
          'trendingScore',
          'trendedAt',
          'network',
          'categories',
          'collection',
        ];
      case OrderBy.HIGHEST_PRICE:
      case OrderBy.LOWEST_PRICE:
        return ['_id', 'id', 'bestListPriceUsd', 'network', 'categories', 'collection'];
      default:
        return ['_id', 'id', 'network', 'categories', 'collection'];
    }
  })();

  const searchResult = await search(MeiliIndex.COLLECTIBLES, {
    query: keyword,
    sort,
    filter,
    limit,
    cursor,
    attributesToRetrieve,
  });

  const mongoSort = (() => {
    switch (orderBy) {
      case OrderBy.TRENDING:
        return { trendedAt: -1, trendingScore: -1, _id: 1 };
      case OrderBy.HIGHEST_PRICE:
        return { 'markets.bestListPriceUsd': -1, _id: 1 };
      case OrderBy.LOWEST_PRICE:
        return { 'markets.bestListPriceUsd': 1, _id: 1 };
      default:
        return { _id: 1 };
    }
  })();

  const result = await CollectibleModel()
    .find({
      _id: { $in: searchResult.items.map((item) => item._id) },
    })
    .sort(mongoSort as any)
    .lean<Lean<Collectible[]>>();
  if (withCollection) {
    await CollectibleModel().populate(result, {
      path: 'collection',
      model: CollectionModel(),
      select: '_id name avatar links',
      options: { lean: true },
    });
  }

  return {
    items: result,
    cursor: searchResult.cursor,
  };
};

export const findCollectibleById = async (
  _id: string | ObjectId,
  withCollection = false,
) => {
  const collectible = await CollectibleModel()
    .findOne({
      _id,
    })
    .lean<Lean<Collectible>>();
  if (withCollection) {
    await CollectibleModel().populate(collectible, {
      path: 'collection',
      model: CollectionModel(),
      select: '_id name avatar links',
      options: { lean: true },
    });
  }
  return collectible;
};
