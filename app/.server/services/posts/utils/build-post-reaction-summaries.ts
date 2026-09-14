import type { Prisma, PrismaClient } from '@prisma/client';

import { REACTION_KINDS } from '~/lib/posts/reactions/reaction-meta';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

/** Two bounded page-wide queries, never the complete list of participating users. */
async function queryPostReactionSummaries(
  db: Pick<Prisma.TransactionClient, 'postReaction'>,
  postIds: readonly string[],
  userId?: string | null,
): Promise<Map<string, ReactionSummary>> {
  const ids = [...new Set(postIds)];
  const summaries = new Map<string, ReactionSummary>(
    ids.map((id) => [id, { total: 0, byKind: {}, myKinds: [] }]),
  );
  if (!ids.length) return summaries;
  const [counts, myReactions] = await Promise.all([
    db.postReaction.groupBy({
      by: ['postId', 'kind'],
      where: { postId: { in: ids } },
      _count: { _all: true },
    }),
    userId
      ? db.postReaction.findMany({
          where: { postId: { in: ids }, userId },
          select: { postId: true, kind: true },
        })
      : Promise.resolve([]),
  ]);
  for (const row of counts) {
    const summary = summaries.get(row.postId);
    if (!summary) continue;
    summary.byKind[row.kind] = row._count._all;
    summary.total += row._count._all;
  }
  for (const { postId, kind } of myReactions) {
    const summary = summaries.get(postId);
    if (summary && !summary.myKinds.includes(kind)) {
      summary.myKinds.push(kind);
    }
  }
  for (const summary of summaries.values()) {
    summary.myKinds.sort(
      (left, right) => REACTION_KINDS.indexOf(left) - REACTION_KINDS.indexOf(right),
    );
  }
  return summaries;
}

export async function buildPostReactionSummaries(
  db: Pick<PrismaClient, '$transaction'>,
  postIds: readonly string[],
  userId?: string | null,
): Promise<Map<string, ReactionSummary>> {
  if (!postIds.length) return new Map();
  // Both queries must observe the same version of the rows. Otherwise a
  // concurrent selection could disagree with its own aggregate count.
  return db.$transaction((tx) => queryPostReactionSummaries(tx, postIds, userId), {
    isolationLevel: 'RepeatableRead',
  });
}
