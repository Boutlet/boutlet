import AssetModel, { type Asset } from '~/.server/db/mongoose/models/asset';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { OrderBy } from '~/common/constants';
import type { Lean } from '~/common/types';

interface SearchAssetsArgs {
  keyword?: string;
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string | null;
}

export const searchAssets = async ({
  keyword,
  orderBy,
  limit,
  cursor,
}: SearchAssetsArgs) => {
  const sort = (() => {
    switch (orderBy) {
      case OrderBy.TRENDING:
        return ['trendedAt:desc', 'trendingScore:desc', 'id:asc'];
      default:
        return ['id:asc'];
    }
  })();

  const filter = (() => {
    const filters: string[] = [];
    switch (orderBy) {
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
          'tags',
        ];
    }
  })();

  const searchResult = await search(MeiliIndex.ASSETS, {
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
      default:
        return { _id: 1 };
    }
  })();

  const result = await AssetModel()
    .find({
      _id: { $in: searchResult.items.map((item) => item._id) },
    })
    .sort(mongoSort as any)
    .lean<Lean<Asset[]>>();

  return {
    items: result,
    cursor: searchResult.cursor,
  };
};
