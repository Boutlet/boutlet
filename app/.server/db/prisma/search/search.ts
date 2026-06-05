import { parseCursor, toCursor } from './cursor';

type SortDirection = 'asc' | 'desc';
type OrderBy = Record<string, any> | Array<Record<string, any>>; // nested orderBy 지원

export interface SearchResult<T> {
  cursor: string | null;
  items: T[];
}

export interface SearchTotalResult<T> {
  total: number;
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

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

/** orderBy를 배열로 normalize */
function normalizeOrderBy(orderBy?: OrderBy): Array<Record<string, any>> {
  if (!orderBy) return [{ id: 'asc' }];
  return Array.isArray(orderBy) ? orderBy : [orderBy];
}

/**
 * nested orderBy를 dot-path로 flatten
 * 예) { stats: { lifetimeAvgScore: 'desc' } } -> ["stats.lifetimeAvgScore", "desc"]
 */
function flattenOrderBy(
  obj: any,
  prefix = '',
): Array<[path: string, dir: SortDirection]> {
  const out: Array<[string, SortDirection]> = [];

  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;

    if (v === 'asc' || v === 'desc') {
      out.push([key, v]);
      continue;
    }

    // nested
    out.push(...flattenOrderBy(v, key));
  }

  return out;
}

function getOrderByPaths(orderByArr: Array<Record<string, any>>) {
  const out: Array<[string, SortDirection]> = [];
  for (const obj of orderByArr) out.push(...flattenOrderBy(obj));
  return out;
}

/** dot-path로 item에서 값 읽기 */
function getByPath(obj: any, path: string) {
  return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
}

/**
 * dot-path 기반 cursor fields 추출
 * cursorObj 형태: { "stats.lifetimeAvgScore": 87.3, "createdAt": Date, "id": "..." }
 */
function pickCursorFieldsByPath(item: any, orderByArr: Array<Record<string, any>>) {
  const paths = getOrderByPaths(orderByArr).map(([p]) => p);
  const out: Record<string, any> = {};

  for (const p of paths) {
    const v = getByPath(item, p);
    if (v !== undefined) out[p] = v;
  }

  return out;
}

/**
 * dot-path를 Prisma where object로 세팅
 * - 1:1 relation(stats.xxx): stats: { is: { xxx: ... } }
 * - top-level scalar: field: ...
 */
function setNestedWhere(
  out: any,
  path: string,
  value: any,
  mode: 'equals' | 'compare',
  op?: 'lt' | 'gt',
) {
  const parts = path.split('.');

  // relation 1-depth: stats.lifetimeAvgScore
  if (parts.length === 2) {
    const [rel, field] = parts;

    out[rel] ??= {};
    out[rel].is ??= {};

    if (mode === 'compare') out[rel].is[field] = { [op!]: value };
    else out[rel].is[field] = value;

    return;
  }

  // top-level scalar: createdAt / id / mintedAt ...
  if (parts.length === 1) {
    const [field] = parts;
    if (mode === 'compare') out[field] = { [op!]: value };
    else out[field] = value;
    return;
  }

  // 필요하면 2-depth 이상도 확장 가능
  throw new Error(`Unsupported cursor path depth: ${path}`);
}

/**
 * Mongo의 $or 개념을 dot-path + relation(1:1) 지원 형태로 생성:
 * (A > a) OR (A = a AND B > b) OR (A = a AND B = b AND C > c)
 */
function buildCursorWhereFromPaths<TWhere extends Record<string, any>>(
  cursorObj: Record<string, any>,
  orderByArr: Array<Record<string, any>>,
): TWhere {
  const keys = getOrderByPaths(orderByArr);

  const cursorEntries = keys
    .map(([path, dir]) => [path, dir, cursorObj[path]] as const)
    .filter(([, , v]) => v !== undefined);

  if (cursorEntries.length === 0) return {} as TWhere;

  // 단일 키
  if (cursorEntries.length === 1) {
    const [p, dir, v] = cursorEntries[0];
    const op = dir === 'desc' ? 'lt' : 'gt';
    const cond: any = {};
    setNestedWhere(cond, p, v, 'compare', op);
    return cond as TWhere;
  }

  const OR: any[] = [];

  for (let i = 0; i < cursorEntries.length; i++) {
    const cond: any = {};

    // 이전 키들은 equality
    for (let j = 0; j < i; j++) {
      const [prevPath, , prevValue] = cursorEntries[j];
      setNestedWhere(cond, prevPath, prevValue, 'equals');
    }

    // 현재 키는 비교
    const [curPath, curDir, curValue] = cursorEntries[i];
    const op = curDir === 'desc' ? 'lt' : 'gt';
    setNestedWhere(cond, curPath, curValue, 'compare', op);

    OR.push(cond);
  }

  return { OR } as unknown as TWhere;
}

function mergeWhere<TWhere extends Record<string, any>>(
  base?: TWhere,
  cursorWhere?: TWhere,
): TWhere | undefined {
  if (!base && !cursorWhere) return undefined;
  if (base && !cursorWhere) return base;
  if (!base && cursorWhere) return cursorWhere;
  return { AND: [base, cursorWhere] } as any;
}

/**
 * 핵심: Prisma cursor 기반 검색 (nested orderBy + 1:1 relation stats 지원)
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
  const cursorStr = options?.cursor ?? null;

  const cursorObj = cursorStr ? parseCursor<Record<string, any>>(cursorStr) : null;
  const cursorWhere = cursorObj
    ? buildCursorWhereFromPaths<TWhere>(cursorObj, orderByArr)
    : undefined;

  const where = mergeWhere(options?.where, cursorWhere);
  const take = limit + 1;

  const args: any = { where, orderBy: orderByArr, take };
  if (options?.select) args.select = options.select;
  if (options?.include) args.include = options.include;

  const rows = await delegate.findMany(args as TArgs);

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  const nextCursor =
    hasMore && items.length > 0
      ? toCursor(pickCursorFieldsByPath(items[items.length - 1], orderByArr))
      : null;

  return { cursor: nextCursor, items };
}
