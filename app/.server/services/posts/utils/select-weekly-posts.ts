import type { Prisma } from '@prisma/client';

import { parseCursor, toCursor } from '~/.server/db/prisma/search/cursor';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { InvalidException } from '~/.server/lib/exceptions';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const rankingSelect = {
  id: true,
  reactionCount: true,
  readCount: true,
  commentCount: true,
  publishedAt: true,
} as const;
const rankingOrder: Prisma.PostOrderByWithRelationInput[] = [
  { reactionCount: 'desc' },
  { readCount: 'desc' },
  { commentCount: 'desc' },
  { publishedAt: 'desc' },
  { id: 'asc' },
];

type RankingPost = Prisma.PostGetPayload<{ select: typeof rankingSelect }>;
type RankingReader = {
  findMany(args: {
    where: Prisma.PostWhereInput;
    select: typeof rankingSelect;
    orderBy: Prisma.PostOrderByWithRelationInput[];
    take: number;
  }): Promise<RankingPost[]>;
};
type WeeklyCursor = RankingPost & { asOf: Date };

/** Same cursor format in the WebApp SSR loader and the Server pagination API. */
export function parseWeeklyPostsCursor(cursor: string, now = new Date()): WeeklyCursor {
  const invalid = () => new InvalidException('Invalid weekly posts cursor');
  if (!cursor || cursor.length > 2048 || !/^[A-Za-z0-9_+/-]+={0,2}$/.test(cursor))
    throw invalid();
  let values: WeeklyCursor;
  try {
    values = parseCursor<WeeklyCursor>(cursor);
  } catch {
    throw invalid();
  }
  const isDate = (value: unknown): value is Date =>
    value instanceof Date && Number.isFinite(value.getTime()) && value.getTime() >= 0;
  if (
    !values ||
    typeof values !== 'object' ||
    Object.keys(values).sort().join(',') !==
      'asOf,commentCount,id,publishedAt,reactionCount,readCount' ||
    typeof values.id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(values.id) ||
    !isDate(values.asOf) ||
    !isDate(values.publishedAt) ||
    values.asOf.getTime() > now.getTime() + 60_000 ||
    values.publishedAt > values.asOf ||
    ![values.reactionCount, values.readCount, values.commentCount].every(
      (value) => Number.isInteger(value) && value >= 0 && value <= 2147483647,
    )
  )
    throw invalid();
  return values;
}

/**
 * Visit newest seven-day windows first, ranking only within each window.
 * Order by reactions, reads, comments, publication (descending), then ID (ascending).
 * Carry the initial asOf in the cursor so boundaries cannot move between pages.
 * Jump directly to the next occupied window and hydrate only the selected IDs.
 * Keep this helper in sync with the counterpart in the other project.
 */
export async function selectWeeklyPostIds({
  reader,
  where,
  limit = 100,
  cursor,
  signal,
  now = new Date(),
}: {
  reader: RankingReader;
  where: Prisma.PostWhereInput;
  limit?: number;
  cursor?: string | null;
  signal?: AbortSignal;
  now?: Date;
}): Promise<{ ids: string[]; cursor: string | null }> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
    throw new InvalidException('Weekly posts limit must be between 1 and 1000');
  const previous = cursor ? parseWeeklyPostsCursor(cursor, now) : null;
  const asOf = previous?.asOf ?? now;
  const weekOf = (date: Date) => Math.floor((asOf.getTime() - date.getTime()) / WEEK_MS);
  let week = previous ? weekOf(previous.publishedAt!) : 0;
  let withinWeekCursor = cursor;
  const selected: RankingPost[] = [];
  const result = (hasMore: boolean) => ({
    ids: selected.map((post) => post.id),
    cursor:
      hasMore && selected.length
        ? toCursor({ ...selected[selected.length - 1], asOf })
        : null,
  });

  while (selected.length < limit) {
    signal?.throwIfAborted();
    const upper = new Date(asOf.getTime() - week * WEEK_MS);
    const lower = new Date(upper.getTime() - WEEK_MS);
    // (lower, upper] assigns an exact seven-day boundary to the older window.
    const page = await searchPrisma(reader, {
      where: { AND: [where, { publishedAt: { gt: lower, lte: upper } }] },
      select: rankingSelect,
      orderBy: rankingOrder,
      limit: limit - selected.length,
      cursor: withinWeekCursor,
    });
    signal?.throwIfAborted();
    selected.push(...page.items);
    if (page.cursor) return result(true);

    const [older] = await reader.findMany({
      where: { AND: [where, { publishedAt: { lte: lower } }] },
      select: rankingSelect,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      take: 1,
    });
    signal?.throwIfAborted();
    if (!older?.publishedAt) return result(false);
    if (selected.length === limit) return result(true);
    week = weekOf(older.publishedAt);
    withinWeekCursor = null;
  }
  return result(false);
}
