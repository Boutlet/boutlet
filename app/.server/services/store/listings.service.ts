import prisma from '~/.server/db/prisma/prisma';
import type {
  ListingSourceType,
  ListingStatus,
} from '~/.server/db/prisma/search/searchable-listing';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { OrderBy } from '~/common/constants';

// * 소셜 검색
interface SearchListingsArgs {
  orderBy?: OrderBy;
  limit?: number;
  sourceType?: ListingSourceType;
  keyword?: string;
  categories?: string[];
  tags?: string[];
  status?: ListingStatus;
  cursor?: string | null;
}

export const searchListings = async ({
  orderBy,
  limit,
  sourceType,
  keyword,
  categories,
  tags,
  status,
  cursor,
}: SearchListingsArgs) => {
  const sort = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
        return ['createdAt:desc', 'id:desc'];
      case OrderBy.ASC:
        return ['createdAt:asc', 'id:desc'];
      default:
        return ['createdAt:desc', 'id:desc'];
    }
  })();

  const filter = (() => {
    const filters: string[] = [];
    switch (orderBy) {
      default:
        break;
    }
    if (sourceType) {
      filters.push(`sourceType = "${sourceType}"`);
    }
    if (categories && categories.length > 0) {
      filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
    }
    if (tags && tags.length > 0) {
      filters.push(`tags IN [${tags.map((t) => `"${t}"`).join(', ')}]`);
    }
    if (status) {
      filters.push(`status = "${status}"`);
    }
    return filters;
  })();

  const attributesToRetrieve = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
      case OrderBy.ASC:
        return ['id', 'sourceType', 'status', 'categories', 'tags', 'createdAt'];
      default:
        return ['id', 'sourceType', 'status', 'categories', 'tags', 'createdAt'];
    }
  })();

  const searchResult = await search<{ id: string }>(MeiliIndex.LISTINGS, {
    query: keyword,
    sort,
    filter,
    limit,
    cursor,
    attributesToRetrieve,
  });
  if (searchResult.items.length === 0) {
    return {
      items: [] as typeof pgResult,
      cursor: null,
    };
  }

  const pgOrderBy = (() => {
    switch (orderBy) {
      case OrderBy.DESC:
        return [{ createdAt: 'desc' }, { id: 'desc' }];
      case OrderBy.ASC:
        return [{ createdAt: 'asc' }, { id: 'asc' }];
      default:
        return [{ createdAt: 'desc' }, { id: 'desc' }];
    }
  })();
  // PG에서 id로 정렬된 결과 가져오기
  const pgResult = await prisma.listing.findMany({
    where: {
      id: { in: searchResult.items.map((item) => item.id) },
    },
    orderBy: pgOrderBy as any,
  });

  return {
    items: pgResult,
    cursor: searchResult.cursor,
  };
};
