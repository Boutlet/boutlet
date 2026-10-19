import type { Prisma, PrismaClient } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';
import { POST_PARTICIPATIONS_LIMIT } from '~/lib/posts/post-participations';

import { hydrateDiscoveryRows } from '../discovery/discovery-hydrate';
import { buildDirectConnectedPostWhere } from './utils/build-connected-post-where';
import { buildQuotePostPolicy } from './utils/build-quote-post-policy';
import {
  compareParticipationRecommendation,
  type ParticipationRankingCandidate,
} from './utils/participation-ranking';
import { readConnectedPostTarget } from './utils/read-connected-post-target';

const BATCH_SIZE = 200;
const RANKING_CACHE_MS = 15_000;
const MAX_RANKING_CACHE_ENTRIES = 128;
const candidateSelect = {
  id: true,
  reactionCount: true,
  commentCount: true,
  publishedAt: true,
  updatedAt: true,
  lastEditedAt: true,
  signal: {
    select: {
      id: true,
      revisions: {
        orderBy: { version: 'desc' },
        take: 1,
        select: { id: true, sourcePostUpdatedAt: true, redactedAt: true },
      },
    },
  },
} as const satisfies Prisma.PostSelect;

function submissionSelect(now: Date) {
  return {
    id: true,
    latestVersion: true,
    status: true,
    versions: {
      orderBy: { version: 'desc' },
      take: 1,
      select: {
        id: true,
        version: true,
        signalId: true,
        signalRevisionId: true,
        submittedAt: true,
        policyVersion: { select: { rubricVersion: true } },
        evaluations: {
          where: { status: 'SUCCEEDED', completedAt: { not: null, lte: now } },
          orderBy: [{ completedAt: 'desc' }, { id: 'asc' }],
          take: 1,
          select: {
            scoreBps: true,
            suggestedVerdict: true,
            rubricVersion: true,
            redactedAt: true,
          },
        },
        decisions: {
          where: { publishedAt: { not: null, lte: now } },
          orderBy: { version: 'desc' },
          take: 1,
          select: { scoreBps: true, verdict: true, redactedAt: true },
        },
      },
    },
  } as const satisfies Prisma.BountySubmissionSelect;
}

type Candidate = Prisma.PostGetPayload<{ select: typeof candidateSelect }>;
type Submission = Prisma.BountySubmissionGetPayload<{
  select: ReturnType<typeof submissionSelect>;
}>;
type Reader = Pick<PrismaClient, 'post' | 'channelMember' | 'bountySubmission'>;

function validScore(score: number | null | undefined): score is number {
  return Number.isInteger(score) && score! >= 0 && score! <= 10_000;
}

function verdictScore(verdict: string | null, score: number | null) {
  if (['DUPLICATE', 'INELIGIBLE', 'REJECTED', 'INSUFFICIENT_EVIDENCE'].includes(verdict!))
    return 0;
  return verdict === 'ACCEPTED' && validScore(score) ? score : null;
}

/** Never transfer an old good score onto edited content or a different submission. */
function qualityScores(rows: Candidate[], submissions: Submission[]) {
  const bySignal = new Map(
    rows.flatMap((row) => (row.signal ? [[row.signal.id, row] as const] : [])),
  );
  const selected = new Map<string, { at: number; id: string; score: number | null }>();
  for (const submission of submissions) {
    const version = submission.versions[0];
    if (!version || version.version !== submission.latestVersion) continue;
    const post = bySignal.get(version.signalId);
    const revision = post?.signal?.revisions[0];
    if (
      !post ||
      !revision ||
      revision.redactedAt ||
      revision.id !== version.signalRevisionId
    )
      continue;
    // lastEditedAt changes on content edits; updatedAt also changes for localization
    // and counters. Those metadata writes must not invalidate an unchanged evaluation.
    const contentAt = Math.max(
      post.lastEditedAt?.getTime() ?? 0,
      post.publishedAt?.getTime() ?? 0,
    );
    const sourceAt = revision.sourcePostUpdatedAt.getTime();
    if (
      !Number.isFinite(sourceAt) ||
      sourceAt < contentAt ||
      sourceAt > post.updatedAt.getTime()
    )
      continue;
    const decision = version.decisions[0];
    const run = version.evaluations[0];
    const score = decision
      ? decision.redactedAt
        ? null
        : verdictScore(decision.verdict, decision.scoreBps)
      : submission.status === 'REJECTED'
        ? 0
        : run &&
            !run.redactedAt &&
            run.rubricVersion === version.policyVersion.rubricVersion
          ? verdictScore(run.suggestedVerdict, run.scoreBps)
          : null;
    const at = version.submittedAt.getTime();
    const previous = selected.get(post.id);
    // Multiple rounds can reference one Signal. Use its newest current submission,
    // including an unscored one, instead of taking a historical maximum.
    if (!previous || at > previous.at || (at === previous.at && version.id < previous.id))
      selected.set(post.id, { at, id: version.id, score });
  }
  return selected;
}

/** Injectable reader keeps ranking/access regressions independent of a live database. */
export function createRecommendedPostParticipations({
  reader,
  hydrate,
}: {
  reader: Reader;
  hydrate: typeof hydrateDiscoveryRows;
}) {
  // IDs only, partitioned by viewer/access and short-lived. Content edits/publication
  // invalidate the signature immediately; evaluations/engagement refresh in 15s.
  const rankingCache = new Map<string, { ids: string[]; expiresAt: number }>();
  return async ({
    postId,
    userId,
    signal,
  }: {
    postId: string;
    userId?: string;
    signal: AbortSignal;
  }) => {
    if (!postId.trim() || postId.length > 32)
      throw new InvalidException('Invalid participation source');
    signal.throwIfAborted();
    const memberships = userId
      ? await reader.channelMember.findMany({
          where: { userId, status: 'ACTIVE' },
          select: { channelId: true },
        })
      : [];
    const accessibleChannelIds = memberships.map((membership) => membership.channelId);
    const now = new Date();
    const policy = buildQuotePostPolicy({ userId, accessibleChannelIds, now });
    const target = await readConnectedPostTarget(reader, postId, policy);
    if (!target.boutId) throw new NotFoundException('Participation source not found');
    const where = buildDirectConnectedPostWhere(target, policy, 'signal');
    signal.throwIfAborted();
    const stats = await reader.post.aggregate({
      where,
      _count: { _all: true },
      _max: { lastEditedAt: true, publishedAt: true },
    });
    signal.throwIfAborted();
    const totalCount = stats._count._all;
    const cacheKey = JSON.stringify({
      postId,
      userId: userId ?? null,
      memberships: [...accessibleChannelIds].sort(),
      stats,
    });
    for (const [key, entry] of rankingCache)
      if (entry.expiresAt <= Date.now()) rankingCache.delete(key);
    let rankedIds = rankingCache.get(cacheKey)?.ids;
    if (!rankedIds) {
      let best: ParticipationRankingCandidate[] = [];
      let afterId: string | undefined;
      while (true) {
        signal.throwIfAborted();
        const rows = await reader.post.findMany({
          where: afterId ? { AND: [where, { id: { gt: afterId } }] } : where,
          select: candidateSelect,
          orderBy: { id: 'asc' },
          take: BATCH_SIZE,
        });
        signal.throwIfAborted();
        const signalIds = rows.flatMap((post) => (post.signal ? [post.signal.id] : []));
        const submissions = signalIds.length
          ? await reader.bountySubmission.findMany({
              where: {
                withdrawnAt: null,
                status: { not: 'WITHDRAWN' },
                versions: { some: { signalId: { in: signalIds } } },
              },
              select: submissionSelect(now),
            })
          : [];
        signal.throwIfAborted();
        const scores = qualityScores(rows, submissions);
        best = [
          ...best,
          ...rows.map((row) => ({
            id: row.id,
            reactionCount: row.reactionCount,
            commentCount: row.commentCount,
            publishedAt: row.publishedAt,
            qualityScoreBps: scores.get(row.id)?.score ?? null,
          })),
        ]
          .sort(compareParticipationRecommendation)
          .slice(0, POST_PARTICIPATIONS_LIMIT);
        if (rows.length < BATCH_SIZE) break;
        afterId = rows.at(-1)!.id;
      }
      rankedIds = best.map((post) => post.id);
      rankingCache.set(cacheKey, {
        ids: rankedIds,
        expiresAt: Date.now() + RANKING_CACHE_MS,
      });
      while (rankingCache.size > MAX_RANKING_CACHE_ENTRIES)
        rankingCache.delete(rankingCache.keys().next().value!);
    }
    // Revalidate the source and every winner after the scan. Only three documents
    // are hydrated; evaluation prompts, explanations and scores stay server-only.
    signal.throwIfAborted();
    await readConnectedPostTarget(reader, postId, policy);
    const bundle = await hydrate(rankedIds, where, { userId, accessibleChannelIds });
    signal.throwIfAborted();
    return { ...bundle, cursor: null, totalCount };
  };
}

export const searchRecommendedPostParticipations = createRecommendedPostParticipations({
  reader: prisma,
  hydrate: hydrateDiscoveryRows,
});
