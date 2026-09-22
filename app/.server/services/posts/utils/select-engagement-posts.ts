import type { Prisma } from '@prisma/client';

const RANKING_BATCH_SIZE = 500;
const rankingSelect = {
  id: true,
  reactionCount: true,
  commentCount: true,
  publishedAt: true,
} as const;

type RankingPost = Prisma.PostGetPayload<{ select: typeof rankingSelect }>;
type RankingReader = {
  findMany(args: {
    where: Prisma.PostWhereInput;
    select: typeof rankingSelect;
    orderBy: { id: 'asc' };
    take: number;
  }): Promise<RankingPost[]>;
};

function compareEngagement(a: RankingPost, b: RankingPost) {
  return (
    b.reactionCount + b.commentCount - (a.reactionCount + a.commentCount) ||
    (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

/**
 * Rank the entire authorized time window using only scalar metrics. Keep memory
 * bounded and hydrate/sign at most `limit` documents after choosing the winners.
 */
export async function selectEngagementPostIds({
  reader,
  where,
  limit,
  signal,
}: {
  reader: RankingReader;
  where: Prisma.PostWhereInput;
  limit: number;
  signal?: AbortSignal;
}): Promise<string[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new RangeError('Engagement ranking limit must be between 1 and 100');

  let best: RankingPost[] = [];
  let afterId: string | undefined;
  while (true) {
    signal?.throwIfAborted();
    const rows = await reader.findMany({
      where: afterId ? { AND: [where, { id: { gt: afterId } }] } : where,
      select: rankingSelect,
      orderBy: { id: 'asc' },
      take: RANKING_BATCH_SIZE,
    });
    signal?.throwIfAborted();
    best = [...best, ...rows].sort(compareEngagement).slice(0, limit);
    if (rows.length < RANKING_BATCH_SIZE) break;
    afterId = rows[rows.length - 1].id;
  }
  return best.map((post) => post.id);
}
