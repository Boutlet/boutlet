import type { Prisma } from '@prisma/client';

import { parseCursor, toCursor } from '~/.server/db/prisma/search/cursor';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { InvalidException } from '~/.server/lib/exceptions';

const DAY_MS = 24 * 60 * 60 * 1000;
export type EngagementWindowDays = 3 | 7;

export function getEngagementWindowDays(orderBy?: string): EngagementWindowDays | null {
  if (orderBy === 'weekly-engagement-desc') return 7;
  if (orderBy === 'three-day-engagement-desc') return 3;
  return null;
}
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
type WindowedCursor = RankingPost & { asOf: Date; windowDays?: 3 };

/** Same cursor format in the WebApp SSR loader and the Server pagination API. */
export function parseWindowedPostsCursor(
  cursor: string,
  now = new Date(),
  windowDays: EngagementWindowDays = 7,
): WindowedCursor {
  const invalid = () => new InvalidException('Invalid windowed posts cursor');
  if (!cursor || cursor.length > 2048 || !/^[A-Za-z0-9_+/-]+={0,2}$/.test(cursor))
    throw invalid();
  let values: WindowedCursor;
  try {
    values = parseCursor<WindowedCursor>(cursor);
  } catch {
    throw invalid();
  }
  const isDate = (value: unknown): value is Date =>
    value instanceof Date && Number.isFinite(value.getTime()) && value.getTime() >= 0;
  if (
    !values ||
    typeof values !== 'object' ||
    Object.keys(values).sort().join(',') !==
      (windowDays === 7
        ? 'asOf,commentCount,id,publishedAt,reactionCount,readCount'
        : 'asOf,commentCount,id,publishedAt,reactionCount,readCount,windowDays') ||
    (windowDays === 3 && values.windowDays !== 3) ||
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
 * Visit newest three- or seven-day windows first, ranking only within each window.
 * Order by reactions, reads, comments, publication (descending), then ID (ascending).
 * Carry the initial asOf in the cursor so boundaries cannot move between pages.
 * Jump directly to the next occupied window and hydrate only the selected IDs.
 * Keep this helper in sync with the counterpart in the other project.
 */
export async function selectWindowedPostIds({
  reader,
  where,
  limit = 100,
  cursor,
  signal,
  now = new Date(),
  windowDays = 7,
}: {
  reader: RankingReader;
  where: Prisma.PostWhereInput;
  limit?: number;
  cursor?: string | null;
  signal?: AbortSignal;
  now?: Date;
  windowDays?: EngagementWindowDays;
}): Promise<{ ids: string[]; cursor: string | null }> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
    throw new InvalidException('Windowed posts limit must be between 1 and 1000');
  if (windowDays !== 3 && windowDays !== 7)
    throw new InvalidException('Post ranking window must be three or seven days');
  const windowMs = windowDays * DAY_MS;
  const previous = cursor ? parseWindowedPostsCursor(cursor, now, windowDays) : null;
  const asOf = previous?.asOf ?? now;
  const windowOf = (date: Date) =>
    Math.floor((asOf.getTime() - date.getTime()) / windowMs);
  let window = previous ? windowOf(previous.publishedAt!) : 0;
  let withinWindowCursor = cursor;
  const selected: RankingPost[] = [];
  const result = (hasMore: boolean) => ({
    ids: selected.map((post) => post.id),
    cursor:
      hasMore && selected.length
        ? toCursor({
            ...selected[selected.length - 1],
            asOf,
            // Preserve existing weekly cursors; distinguish the new three-day sort.
            ...(windowDays === 3 ? { windowDays } : {}),
          })
        : null,
  });

  while (selected.length < limit) {
    signal?.throwIfAborted();
    const upper = new Date(asOf.getTime() - window * windowMs);
    const lower = new Date(upper.getTime() - windowMs);
    // (lower, upper] assigns an exact period boundary to the older window.
    const page = await searchPrisma(reader, {
      where: { AND: [where, { publishedAt: { gt: lower, lte: upper } }] },
      select: rankingSelect,
      orderBy: rankingOrder,
      limit: limit - selected.length,
      cursor: withinWindowCursor,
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
    window = windowOf(older.publishedAt);
    withinWindowCursor = null;
  }
  return result(false);
}
