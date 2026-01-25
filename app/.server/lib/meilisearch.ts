import { MeiliSearch } from 'meilisearch';

import { env } from './utils';

export const meili = new MeiliSearch({
  host: env('MEILISEARCH_URL'),
  apiKey: env('MEILISEARCH_API_KEY'),
});

export enum MeiliIndex {
  ASSETS = 'assets',
  COLLECTIONS = 'collections',
  COLLECTIBLES = 'collectibles',
  SOCIAL = 'socials',
  LISTINGS = 'listings',
}

export const assetIndex = meili.index(MeiliIndex.ASSETS);
export const collectionIndex = meili.index(MeiliIndex.COLLECTIONS);
export const collectibleIndex = meili.index(MeiliIndex.COLLECTIBLES);
export const socialIndex = meili.index(MeiliIndex.SOCIAL);
export const listingIndex = meili.index(MeiliIndex.LISTINGS);

// 검색 결과 인터페이스 (searchMongoose와 동일)
interface SearchResult<T> {
  cursor: string | null;
  items: T[];
}

// 검색 옵션 인터페이스 (searchMongoose와 유사)
interface SearchOptions {
  query?: string;
  filter?: string[];
  sort?: string[];
  limit?: number;
  cursor?: string | null;
  attributesToRetrieve?: string[];
  attributesToHighlight?: string[];
}

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

/**
 * 커서 인코딩 (searchMongoose의 toCursor와 동일한 방식)
 */
const encodeCursor = (cursorData: Record<string, any>): string => {
  return Buffer.from(JSON.stringify(cursorData)).toString('base64');
};

/**
 * 커서 디코딩 (searchMongoose의 parseCursor와 동일한 방식)
 */
const decodeCursor = (cursor: string): Record<string, any> => {
  try {
    return JSON.parse(Buffer.from(cursor, 'base64').toString());
  } catch (error) {
    throw new Error(
      `Invalid cursor format: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
};

/**
 * MeiliSearch 필터 값 포맷팅
 */
const formatFilterValue = (value: any): string => {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  if (typeof value === 'string') {
    return `"${value.replace(/"/g, '\\"')}"`;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) {
    return String(value.getTime());
  }
  return `"${String(value).replace(/"/g, '\\"')}"`;
};

/**
 * 커서 기반 필터 조건 생성 (searchMongoose의 buildCursorMatch 로직 참고)
 */
const buildCursorFilter = (cursor: string | null, sort: string[]): string[] => {
  if (!cursor) {
    return [];
  }

  try {
    const cursorOptions = decodeCursor(cursor);

    // 정렬 필드 순서 보장을 위해 sort 키 순서 사용
    const sortKeys = sort.map((s) => s.split(':')[0]);
    const cursorEntries = sortKeys
      .map((key) => [key, cursorOptions[key]])
      .filter(([, value]) => value !== undefined && value !== null);

    if (cursorEntries.length === 0) {
      return [];
    }

    // 단일 필드 정렬인 경우
    if (cursorEntries.length === 1) {
      const [key, value] = cursorEntries[0];
      // 해당 필드의 정렬 방향을 찾아서 사용
      const fieldSort = sort.find((s) => s.startsWith(key + ':'));
      const direction = fieldSort?.split(':')[1] || 'asc';
      const operator = direction === 'desc' ? '<' : '>';
      return [`${key} ${operator} ${formatFilterValue(value)}`];
    }

    // 다중 필드 정렬인 경우 - searchMongoose와 동일한 OR 조건 생성
    const orConditions: string[] = [];

    for (let i = 0; i < cursorEntries.length; i++) {
      const conditions: string[] = [];

      // 이전 필드들은 동일한 값으로 설정
      for (let j = 0; j < i; j++) {
        const [prevKey, prevValue] = cursorEntries[j];
        conditions.push(`${prevKey} = ${formatFilterValue(prevValue)}`);
      }

      // 현재 필드는 비교 조건 설정
      const [currentKey, currentValue] = cursorEntries[i];
      const currentSort = sort.find((s) => s.startsWith(currentKey + ':'));
      const direction = currentSort?.split(':')[1] || 'asc';
      const operator = direction === 'desc' ? '<' : '>';
      conditions.push(`${currentKey} ${operator} ${formatFilterValue(currentValue)}`);

      // 각 조건 그룹을 괄호로 묶기 (AND 조건이 여러 개인 경우)
      const conditionGroup =
        conditions.length > 1 ? `(${conditions.join(' AND ')})` : conditions[0];
      orConditions.push(conditionGroup);
    }

    return [`(${orConditions.join(' OR ')})`];
  } catch (error) {
    throw new Error(
      `Invalid cursor: ${error instanceof Error ? error.message : 'Parse failed'}`,
    );
  }
};

/**
 * 다음 페이지 커서 생성 (searchMongoose의 generateCursor 로직 참고)
 */
const generateCursor = <T extends Record<string, any>>(
  items: T[],
  sort: string[],
): string | null => {
  if (items.length === 0) {
    return null;
  }

  const lastItem = items[items.length - 1];
  const cursorOptions: Record<string, any> = {};

  // 정렬 필드 순서대로 커서 생성 (null/undefined 값도 포함)
  for (const sortField of sort) {
    const [key] = sortField.split(':');
    // undefined가 아닌 모든 값을 포함 (null도 포함)
    if (key in lastItem) {
      cursorOptions[key] = lastItem[key];
    }
  }

  return Object.keys(cursorOptions).length > 0 ? encodeCursor(cursorOptions) : null;
};

/**
 * MeiliSearch 커서 기반 검색 함수 (searchMongoose 로직 기반)
 */
export const search = async <T extends { _id?: string; id: number | string }>(
  index: MeiliIndex,
  options: SearchOptions = {},
): Promise<SearchResult<T>> => {
  const {
    query = '',
    filter = [],
    sort = ['id:asc'], // id를 기본 정렬 필드로 변경 (_id 대신)
    limit = DEFAULT_LIMIT,
    cursor,
    attributesToRetrieve,
    attributesToHighlight,
  } = options;

  // 입력 검증
  const validatedLimit = Math.min(Math.max(1, limit), MAX_LIMIT);

  try {
    const meiliIndex = meili.index(index);

    // 커서 기반 필터 조건 생성
    const cursorFilters = buildCursorFilter(cursor, sort);
    const allFilters = [...filter, ...cursorFilters];

    // 검색 실행 (searchMongoose와 동일하게 +1로 다음 페이지 확인)
    const searchResults = await meiliIndex.search(query, {
      filter: allFilters.length > 0 ? allFilters : undefined,
      sort,
      limit: validatedLimit + 1,
      attributesToRetrieve,
      attributesToHighlight,
    });

    const items = searchResults.hits as T[];

    // 다음 페이지 존재 여부 확인 (searchMongoose와 동일한 로직)
    const hasMore = items.length > validatedLimit;
    if (hasMore) {
      items.pop(); // 추가로 가져온 아이템 제거
    }

    // 다음 커서 생성
    const nextCursor = hasMore ? generateCursor(items, sort) : null;

    return {
      cursor: nextCursor,
      items,
    };
  } catch (error) {
    throw new Error(
      `MeiliSearch error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
};
