import { parseCursor, toCursor } from './cursor';

type SortDirection = 'asc' | 'desc';
type NullsOrder = 'first' | 'last';

type OrderBy = Record<string, any> | Array<Record<string, any>>;

export interface SearchResult<T> {
  cursor: string | null;
  items: T[];
}

export interface SearchOptions<TWhere, TSelect, TInclude> {
  where?: TWhere;
  select?: TSelect;
  include?: TInclude;
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string | null;
}

export type PrismaFindManyDelegate<TItem, TArgs extends Record<string, any>> = {
  findMany(args: TArgs): Promise<TItem[]>;
};

interface OrderKey {
  path: string;
  dir: SortDirection;
  nulls?: NullsOrder;
}

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

function castWhere<TWhere extends Record<string, any>>(
  value: Record<string, any>,
): TWhere {
  return value as unknown as TWhere;
}

function isSortDirection(value: unknown): value is SortDirection {
  return value === 'asc' || value === 'desc';
}

function isSortSpec(
  value: unknown,
): value is { sort: SortDirection; nulls?: NullsOrder } {
  return !!value && typeof value === 'object' && isSortDirection((value as any).sort);
}

/** orderBy를 배열로 normalize + deterministic order를 위해 id tie-breaker 보장 */
function normalizeOrderBy(orderBy?: OrderBy): Array<Record<string, any>> {
  const normalized = !orderBy
    ? [{ id: 'asc' }]
    : Array.isArray(orderBy)
      ? [...orderBy]
      : [orderBy];

  const hasId = extractOrderKeys(normalized).some((key) => key.path === 'id');
  if (!hasId) {
    normalized.push({ id: 'asc' });
  }

  return normalized;
}

/**
 * nested orderBy flatten
 * 예)
 *  { createdAt: 'desc' } -> [{ path: 'createdAt', dir: 'desc' }]
 *  { lastPostedAt: { sort: 'desc', nulls: 'last' } } -> [{ path: 'lastPostedAt', dir: 'desc', nulls: 'last' }]
 *  { stats: { lifetimeAvgScore: 'desc' } } -> [{ path: 'stats.lifetimeAvgScore', dir: 'desc' }]
 */
function flattenOrderBy(obj: any, prefix = ''): OrderKey[] {
  const out: OrderKey[] = [];

  for (const [k, v] of Object.entries(obj ?? {})) {
    const path = prefix ? `${prefix}.${k}` : k;

    if (isSortDirection(v)) {
      out.push({ path, dir: v });
      continue;
    }

    if (isSortSpec(v)) {
      out.push({
        path,
        dir: v.sort,
        nulls: v.nulls,
      });
      continue;
    }

    if (v && typeof v === 'object') {
      out.push(...flattenOrderBy(v, path));
      continue;
    }

    throw new Error(`Unsupported orderBy value at "${path}"`);
  }

  return out;
}

function extractOrderKeys(orderByArr: Array<Record<string, any>>): OrderKey[] {
  return orderByArr.flatMap((obj) => flattenOrderBy(obj));
}

function getByPath(obj: any, path: string) {
  return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
}

function pickCursorFieldsByPath(item: any, orderKeys: OrderKey[]) {
  const out: Record<string, any> = {};

  for (const key of orderKeys) {
    const value = getByPath(item, key.path);
    if (value !== undefined) out[key.path] = value;
  }

  return out;
}

function assertCursorFieldsPresent(item: any, orderKeys: OrderKey[]) {
  const missing = orderKeys
    .map((key) => key.path)
    .filter((path) => getByPath(item, path) === undefined);

  if (missing.length > 0) {
    throw new Error(
      `searchPrisma could not build cursor because selected rows are missing required orderBy fields: ${missing.join(
        ', ',
      )}. Include these fields in select/include or adjust orderBy.`,
    );
  }
}

function buildPathCondition(
  path: string,
  mode: 'equals' | 'compare' | 'isNull' | 'isNotNull',
  value?: any,
  op?: 'lt' | 'gt',
): Record<string, any> {
  const parts = path.split('.');

  const leaf =
    mode === 'equals'
      ? value
      : mode === 'compare'
        ? { [op!]: value }
        : mode === 'isNull'
          ? null
          : { not: null };

  if (parts.length === 1) {
    return { [parts[0]]: leaf };
  }

  if (parts.length === 2) {
    const [rel, field] = parts;
    return {
      [rel]: {
        is: {
          [field]: leaf,
        },
      },
    };
  }

  throw new Error(`Unsupported cursor path depth: ${path}`);
}

function andConditions(...conditions: Array<Record<string, any> | undefined | null>) {
  const filtered = conditions.filter(Boolean) as Record<string, any>[];

  if (filtered.length === 0) return undefined;
  if (filtered.length === 1) return filtered[0];
  return { AND: filtered };
}

function buildEqualityCondition(path: string, value: any) {
  if (value === undefined) {
    throw new Error(`Cursor field "${path}" is missing`);
  }

  if (value === null) {
    return buildPathCondition(path, 'isNull');
  }

  return buildPathCondition(path, 'equals', value);
}

/**
 * nullable order field 여부 판단
 *
 * 중요:
 * - nulls가 명시된 field만 nullable-order field로 취급한다.
 * - nulls가 명시되지 않은 field(id, createdAt, memberCount 등)는
 *   절대 null bucket 분기를 만들지 않는다.
 */
function isNullableOrderKey(key: OrderKey) {
  return key.nulls === 'first' || key.nulls === 'last';
}

/**
 * 현재 key 기준으로 "cursor row 뒤에 오는 row들" 조건 생성
 *
 * forward pagination only
 */
function buildForwardStepCondition(key: OrderKey, cursorValue: any) {
  const compareOp: 'lt' | 'gt' = key.dir === 'desc' ? 'lt' : 'gt';
  const nullable = isNullableOrderKey(key);

  // nullable order key가 아닌데 null cursor가 들어오면 잘못된 cursor
  if (!nullable) {
    if (cursorValue === null) {
      throw new Error(
        `Cursor field "${key.path}" is null, but this order key is not nullable. ` +
          `If this field can be null, specify orderBy as { ${key.path}: { sort: '${key.dir}', nulls: 'first|last' } }.`,
      );
    }

    return buildPathCondition(key.path, 'compare', cursorValue, compareOp);
  }

  const nulls = key.nulls!;

  // cursor value가 null인 경우
  if (cursorValue === null) {
    // nulls last:
    // 이미 null bucket에 진입한 상태이므로 현재 key 기준으로 더 뒤 group 없음
    if (nulls === 'last') {
      return undefined;
    }

    // nulls first:
    // null 뒤에는 non-null 전체가 옴
    return buildPathCondition(key.path, 'isNotNull');
  }

  // cursor value가 non-null인 경우
  const compareCond = buildPathCondition(key.path, 'compare', cursorValue, compareOp);

  // nulls last:
  // non-null 뒤에 null bucket도 뒤따름
  if (nulls === 'last') {
    const nullCond = buildPathCondition(key.path, 'isNull');
    return {
      OR: [compareCond, nullCond],
    };
  }

  // nulls first:
  // non-null 뒤에는 compare 결과만 해당
  return compareCond;
}

/**
 * lexicographic cursor predicate builder
 *
 * (A > a)
 * OR (A = a AND B > b)
 * OR (A = a AND B = b AND C > c)
 *
 * nullable order field 지원:
 * - nulls 명시된 필드만 nullable로 해석
 * - nulls 미명시 필드는 non-nullable key로 처리
 */
function buildCursorWhereFromPaths<TWhere extends Record<string, any>>(
  cursorObj: Record<string, any>,
  orderKeys: OrderKey[],
): TWhere {
  const relevantKeys = orderKeys.filter((key) =>
    Object.prototype.hasOwnProperty.call(cursorObj, key.path),
  );

  if (relevantKeys.length === 0) {
    return castWhere<TWhere>({});
  }

  const orBranches: Record<string, any>[] = [];

  for (let i = 0; i < relevantKeys.length; i++) {
    const currentKey = relevantKeys[i];
    const currentValue = cursorObj[currentKey.path];

    const prefixConditions = relevantKeys
      .slice(0, i)
      .map((key) => buildEqualityCondition(key.path, cursorObj[key.path]));

    const stepCondition = buildForwardStepCondition(currentKey, currentValue);

    if (!stepCondition) {
      continue;
    }

    const branch = andConditions(...prefixConditions, stepCondition);
    if (branch) orBranches.push(branch);
  }

  if (orBranches.length === 0) {
    return castWhere<TWhere>({});
  }

  return castWhere<TWhere>({ OR: orBranches });
}

function mergeWhere<TWhere extends Record<string, any>>(
  base?: TWhere,
  cursorWhere?: TWhere,
): TWhere | undefined {
  const filtered = [base, cursorWhere].filter(Boolean) as TWhere[];

  if (filtered.length === 0) return undefined;
  if (filtered.length === 1) return filtered[0];
  return castWhere<TWhere>({ AND: filtered });
}

/**
 * Prisma cursor-like search helper
 *
 * 지원:
 * - 복합 orderBy
 * - nullable scalar orderBy (nulls 명시된 경우)
 * - 1-depth relation field orderBy (ex: stats.score)
 * - deterministic id tie-breaker 보장
 *
 * 주의:
 * - select/include에 orderBy 필드가 포함되어 있어야 next cursor 생성 가능
 * - nullable 정렬 필드는 반드시 { sort, nulls } 형태로 명시 권장
 */
export async function searchPrisma<
  TItem,
  TWhere extends Record<string, any>,
  TSelect extends Record<string, any> | undefined,
  TInclude extends Record<string, any> | undefined,
  TArgs extends Record<string, any>,
>(
  delegate: PrismaFindManyDelegate<TItem, TArgs>,
  options?: SearchOptions<TWhere, TSelect, TInclude>,
): Promise<SearchResult<TItem>> {
  const limit = Math.min(options?.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  if (limit <= 0) throw new Error('Limit must be greater than 0');

  const orderByArr = normalizeOrderBy(options?.orderBy);
  const orderKeys = extractOrderKeys(orderByArr);

  const cursorStr = options?.cursor ?? null;
  const cursorObj = cursorStr ? parseCursor<Record<string, any>>(cursorStr) : null;

  const cursorWhere = cursorObj
    ? buildCursorWhereFromPaths<TWhere>(cursorObj, orderKeys)
    : undefined;

  const where = mergeWhere(options?.where, cursorWhere);
  const take = limit + 1;

  const args: any = {
    where,
    orderBy: orderByArr,
    take,
  };

  if (options?.select) args.select = options.select;
  if (options?.include) args.include = options.include;

  const rows = await delegate.findMany(args as TArgs);

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  if (items.length > 0) {
    assertCursorFieldsPresent(items[items.length - 1], orderKeys);
  }

  const nextCursor =
    hasMore && items.length > 0
      ? toCursor(pickCursorFieldsByPath(items[items.length - 1], orderKeys))
      : null;

  return {
    cursor: nextCursor,
    items,
  };
}
