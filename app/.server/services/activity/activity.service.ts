import { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { buildConnectedPostPolicy } from '~/.server/services/posts/utils/build-connected-post-where';
import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';
import { ACTIVITY_PAGE_SIZE } from '~/lib/activity/queries';
import type {
  ActivityDecision,
  ActivityEntry,
  ActivityPageData,
  ActivityQuery,
  ActivityReward,
  ActivityStatus,
  ActivityTarget,
} from '~/lib/activity/types';
import type { LeaderboardSeason } from '~/lib/leaderboard/types';
import { signalComposePath } from '~/lib/posts/compose/signal-compose';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { activityRowsSql, effectiveActivityRewardsSql } from './activity-policy';

export class ActivitySeasonNotFoundError extends Error {}

const seasonSelect = {
  id: true,
  slug: true,
  title: true,
  i18n: true,
  lastEditedAt: true,
  lastLocalizedAt: true,
  status: true,
  unitSymbol: true,
  unitDecimals: true,
  startsAt: true,
  submissionsEndAt: true,
} as const satisfies Prisma.SeasonSelect;
const textSelect = {
  title: true,
  i18n: true,
  lastEditedAt: true,
  lastLocalizedAt: true,
} as const;
const postSelect = {
  id: true,
  ...textSelect,
  previewText: true,
  lang: true,
  status: true,
  deletedAt: true,
  authorId: true,
} as const satisfies Prisma.PostSelect;
const decisionSelect = {
  stage: true,
  verdict: true,
  scoreBps: true,
  rationale: true,
  publishedAt: true,
  redactedAt: true,
  i18n: true,
} as const satisfies Prisma.EvaluationDecisionSelect;
const targetSelect = { id: true, boutId: true, missionId: true } as const;
const rewardSelect = {
  id: true,
  seasonId: true,
  amountUnits: true,
  finalizedAt: true,
  adjustments: {
    where: { status: 'APPLIED', kind: 'ENTITLEMENT' },
    orderBy: { appliedAt: 'asc' },
    select: { id: true, deltaUnits: true, appliedAt: true },
  },
  allocation: {
    select: {
      scoreBps: true,
      reason: true,
      i18n: true,
      decision: {
        select: {
          ...decisionSelect,
          submissionVersion: {
            select: {
              version: true,
              signalRevision: { select: { title: true, redactedAt: true, i18n: true } },
              signal: {
                select: { ...targetSelect, status: true, post: { select: postSelect } },
              },
            },
          },
        },
      },
    },
  },
} as const satisfies Prisma.RewardSelect;
type RewardRow = Prisma.RewardGetPayload<{ select: typeof rewardSelect }>;
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function localized(
  row: { i18n?: unknown; lastEditedAt?: Date | null; lastLocalizedAt?: Date | null },
  field: string,
  fallback: string | null,
  language: string,
): string | null {
  const stale =
    row.lastEditedAt && (!row.lastLocalizedAt || row.lastEditedAt > row.lastLocalizedAt);
  const text = object(object(row.i18n)?.[field])?.[language.toLowerCase().split('-')[0]];
  return !stale && typeof text === 'string' && text.trim() ? text.trim() : fallback;
}
function count(value: bigint | number | string): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0)
    throw new Error('Invalid activity count');
  return result;
}
function decision(
  row: Prisma.EvaluationDecisionGetPayload<{ select: typeof decisionSelect }> | null,
  language: string,
  now: Date,
): ActivityDecision | null {
  if (
    !row ||
    row.stage !== 'FINAL' ||
    !row.publishedAt ||
    row.publishedAt > now ||
    row.redactedAt
  )
    return null;
  return {
    stage: row.stage,
    verdict: row.verdict,
    scoreBps: row.scoreBps,
    rationale: localized(row, 'rationale', row.rationale, language),
    publishedAt: row.publishedAt.toISOString(),
  };
}
function postText(
  post: Prisma.PostGetPayload<{ select: typeof postSelect }> | null,
  viewerId: string,
  language: string,
) {
  if (!post || post.authorId !== viewerId || post.deletedAt || post.status === 'DELETED')
    return { title: null, excerpt: null, href: null };
  const translations = projectPostPreviewI18n(post);
  const locale = language.toLowerCase().split('-')[0] as 'en' | 'ko' | 'ja';
  return {
    title: translations?.title?.[locale] ?? post.title,
    excerpt: translations?.previewText?.[locale] ?? post.previewText,
    href: post.status === 'PUBLISHED' ? `/posts/${encodeURIComponent(post.id)}` : null,
  };
}

export async function loadActivityData({
  scope,
  query,
  signal,
  now = new Date(),
}: {
  scope: HomePostsScope;
  query: ActivityQuery;
  signal: AbortSignal;
  now?: Date;
}): Promise<ActivityPageData> {
  signal.throwIfAborted();
  if (!scope.viewerId) throw new Error('Activity authentication required');
  const viewerId = scope.viewerId;
  return prisma.$transaction(
    async (tx) => {
      const rawSeasons = await tx.season.findMany({
        where: {
          status: { in: ['SCHEDULED', 'ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED'] },
          policies: { some: { publishedAt: { lte: now } } },
        },
        select: seasonSelect,
        orderBy: [{ ordinal: 'desc' }, { id: 'asc' }],
      });
      const seasons: LeaderboardSeason[] = rawSeasons.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: localized(row, 'title', row.title, scope.language)!,
        status: row.status as LeaderboardSeason['status'],
        unitSymbol: row.unitSymbol,
        unitDecimals: row.unitDecimals,
        startsAt: row.startsAt.toISOString(),
        submissionsEndAt: row.submissionsEndAt.toISOString(),
      }));
      const all = query.season === 'all';
      const season = all
        ? null
        : query.season
          ? (seasons.find((row) => row.slug === query.season) ?? null)
          : (seasons.find(
              (row) => row.status === 'ACTIVE' || row.status === 'REVIEWING',
            ) ??
            seasons[0] ??
            null);
      if (query.season && !all && !season) throw new ActivitySeasonNotFoundError();
      // No released seasons: All remains useful for ordinary, unrewarded participation.
      const includeAll = all || (!query.season && !season);
      const seasonIds = includeAll
        ? seasons.map((row) => row.id)
        : season
          ? [season.id]
          : [];
      const bySeason = new Map(seasons.map((row) => [row.id, row]));
      const activitySql = activityRowsSql(viewerId, seasonIds, includeAll, now);
      const rewardSql = effectiveActivityRewardsSql(viewerId, seasonIds);
      const statusCounts = await tx.$queryRaw<
        Array<{ status: ActivityStatus; count: bigint }>
      >(
        Prisma.sql`${activitySql} SELECT status, COUNT(*) AS count FROM activity_rows GROUP BY status`,
      );
      const rewardTotals = await tx.$queryRaw<
        Array<{ seasonId: string; amountUnits: string; count: bigint }>
      >(
        Prisma.sql`${rewardSql} SELECT "seasonId", SUM(amount)::text AS "amountUnits", COUNT(*) AS count FROM effective_rewards WHERE amount >= 0 GROUP BY "seasonId"`,
      );
      signal.throwIfAborted();
      const counts = new Map(statusCounts.map((row) => [row.status, count(row.count)]));
      const participationCount = statusCounts
        .filter((row) => row.status !== 'draft')
        .reduce((sum, row) => sum + count(row.count), 0);
      const confirmedRewardCount = rewardTotals.reduce(
        (sum, row) => sum + count(row.count),
        0,
      );
      const totalCount =
        query.tab === 'rewards'
          ? confirmedRewardCount
          : query.status === 'all'
            ? participationCount
            : (counts.get(query.status) ?? 0);
      const page = Math.min(
        query.page,
        Math.max(1, Math.ceil(totalCount / ACTIVITY_PAGE_SIZE)),
      );
      const activityIds =
        query.tab === 'participation'
          ? await tx.$queryRaw<
              Array<{
                id: string;
                kind: 'signal' | 'draft';
                status: ActivityStatus;
                updatedAt: Date;
              }>
            >(
              Prisma.sql`${activitySql} SELECT * FROM activity_rows WHERE ((${query.status} = 'all' AND status <> 'draft') OR status = ${query.status}) ORDER BY "updatedAt" DESC, kind ASC, id ASC LIMIT ${ACTIVITY_PAGE_SIZE} OFFSET ${(page - 1) * ACTIVITY_PAGE_SIZE}`,
            )
          : [];
      const rewardIds =
        query.tab === 'rewards'
          ? await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`${rewardSql} SELECT id FROM effective_rewards WHERE amount >= 0 ORDER BY "finalizedAt" DESC, id ASC LIMIT ${ACTIVITY_PAGE_SIZE} OFFSET ${(page - 1) * ACTIVITY_PAGE_SIZE}`,
            )
          : [];
      const signalIds = activityIds
        .filter((row) => row.kind === 'signal')
        .map((row) => row.id);
      const draftIds = activityIds
        .filter((row) => row.kind === 'draft')
        .map((row) => row.id);
      const signals = signalIds.length
        ? await tx.signal.findMany({
            where: { id: { in: signalIds }, authorActor: { userId: viewerId } },
            select: {
              ...targetSelect,
              status: true,
              post: { select: postSelect },
              revisions: {
                orderBy: { version: 'desc' },
                take: 1,
                select: { version: true },
              },
              _count: {
                select: {
                  submissions: { where: { submission: { seasonId: { in: seasonIds } } } },
                },
              },
              submissions: {
                take: 50,
                where: { submission: { seasonId: { in: seasonIds } } },
                orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
                select: {
                  id: true,
                  version: true,
                  submittedAt: true,
                  signalRevision: { select: { version: true } },
                  submission: {
                    select: {
                      latestVersion: true,
                      seasonId: true,
                      bounty: { select: { ...textSelect } },
                      allocation: {
                        select: {
                          awardUnits: true,
                          settlement: { select: { status: true } },
                        },
                      },
                    },
                  },
                  decisions: {
                    where: {
                      stage: 'FINAL',
                      publishedAt: { lte: now },
                      redactedAt: null,
                    },
                    orderBy: { version: 'desc' },
                    take: 1,
                    select: decisionSelect,
                  },
                },
              },
            },
          })
        : [];
      const drafts = draftIds.length
        ? await tx.composeDraftSlot.findMany({
            where: {
              id: { in: draftIds },
              userId: viewerId,
              kind: 'SIGNAL',
              activePost: { authorId: viewerId, status: 'DRAFT', deletedAt: null },
            },
            select: { ...targetSelect, activePost: { select: postSelect } },
          })
        : [];
      // Use the identical effective ledger policy for inline reward details as the reward tab.
      const inlineIds = signalIds.length
        ? await tx.$queryRaw<Array<{ id: string }>>(
            Prisma.sql`${rewardSql} SELECT r.id FROM effective_rewards r JOIN bounty_allocations a ON a.id=r."allocationId" JOIN evaluation_decisions d ON d.id=a."decisionId" JOIN bounty_submission_versions v ON v.id=d."submissionVersionId" WHERE r.amount >= 0 AND v."signalId" IN (${Prisma.join(signalIds)})`,
          )
        : [];
      const allRewardIds = [
        ...new Set([...rewardIds, ...inlineIds].map((row) => row.id)),
      ];
      const rewardRows = allRewardIds.length
        ? await tx.reward.findMany({
            where: {
              id: { in: allRewardIds },
              beneficiaryActor: { userId: viewerId },
              status: 'FINALIZED',
            },
            select: rewardSelect,
          })
        : [];
      const targets = [
        ...signals,
        ...drafts,
        ...rewardRows.flatMap((row) =>
          row.allocation ? [row.allocation.decision.submissionVersion.signal] : [],
        ),
      ];
      const policy = buildConnectedPostPolicy({ userId: viewerId, now });
      const boutIds = [...new Set(targets.map((row) => row.boutId))];
      const missionIds = [
        ...new Set(targets.flatMap((row) => (row.missionId ? [row.missionId] : []))),
      ];
      const bouts = boutIds.length
        ? await tx.bout.findMany({
            where: { AND: [policy.visibleBoutWhere, { id: { in: boutIds } }] },
            select: {
              id: true,
              ...textSelect,
              rootPostId: true,
              rootPost: { select: postSelect },
              status: true,
            },
          })
        : [];
      const missions = missionIds.length
        ? await tx.mission.findMany({
            where: {
              AND: [
                policy.visibleMissionWhere,
                { id: { in: missionIds } },
                { bout: policy.visibleBoutWhere },
              ],
            },
            select: {
              id: true,
              ...textSelect,
              postId: true,
              post: { select: postSelect },
              activeChoiceVersionId: true,
              status: true,
            },
          })
        : [];
      const byBout = new Map(bouts.map((row) => [row.id, row]));
      const byMission = new Map(missions.map((row) => [row.id, row]));
      const target = (row: {
        boutId: string;
        missionId: string | null;
      }): ActivityTarget => {
        const entity = row.missionId
          ? byMission.get(row.missionId)
          : byBout.get(row.boutId);
        const postId = entity
          ? 'postId' in entity
            ? entity.postId
            : entity.rootPostId
          : null;
        const publicPost = entity
          ? 'post' in entity
            ? entity.post
            : entity.rootPost
          : null;
        const locale = scope.language.toLowerCase().split('-')[0] as 'en' | 'ja' | 'ko';
        const postTitle = publicPost
          ? (projectPostPreviewI18n(publicPost)?.title?.[locale] ?? publicPost.title)
          : null;
        return {
          kind: row.missionId ? 'MISSION' : 'BOUT',
          title: entity
            ? postTitle || localized(entity, 'title', entity.title, scope.language)
            : null,
          href: postId ? `/posts/${encodeURIComponent(postId)}` : null,
        };
      };
      const mapReward = (row: RewardRow): ActivityReward => {
        const season = bySeason.get(row.seasonId)!;
        const allocation = row.allocation!;
        const version = allocation.decision.submissionVersion;
        const publishedDecision = decision(allocation.decision, scope.language, now);
        const adjustmentUnits = row.adjustments.reduce(
          (sum, a) => sum + BigInt(a.deltaUnits.toFixed(0)),
          0n,
        );
        const targetData = target(version.signal);
        const source =
          targetData.title !== null &&
          version.signal.status === 'ACTIVE' &&
          !version.signalRevision.redactedAt
            ? postText(version.signal.post, viewerId, scope.language)
            : { title: null, excerpt: null, href: null };
        return {
          id: row.id,
          seasonId: season.id,
          seasonTitle: season.title,
          unitSymbol: season.unitSymbol,
          unitDecimals: season.unitDecimals,
          amountUnits: (BigInt(row.amountUnits.toFixed(0)) + adjustmentUnits).toString(),
          baseAmountUnits: row.amountUnits.toFixed(0),
          adjustmentUnits: adjustmentUnits.toString(),
          finalizedAt: row.finalizedAt.toISOString(),
          target: targetData,
          postTitle:
            source.href &&
            version.signal.status === 'ACTIVE' &&
            !version.signalRevision.redactedAt
              ? localized(
                  version.signalRevision,
                  'title',
                  version.signalRevision.title,
                  scope.language,
                )
              : null,
          postHref: version.signal.status === 'ACTIVE' ? source.href : null,
          submissionVersion: version.version,
          scoreBps:
            publishedDecision?.stage === 'FINAL' ? publishedDecision.scoreBps : null,
          reason:
            publishedDecision?.stage === 'FINAL' ? publishedDecision.rationale : null,
          adjustments: row.adjustments.map((a) => ({
            id: a.id,
            deltaUnits: a.deltaUnits.toFixed(0),
            appliedAt: (a.appliedAt ?? row.finalizedAt).toISOString(),
          })),
        };
      };
      const rewardMap = new Map(rewardRows.map((row) => [row.id, mapReward(row)]));
      const signalMap = new Map(signals.map((row) => [row.id, row]));
      const draftMap = new Map(drafts.map((row) => [row.id, row]));
      const entries: ActivityEntry[] = activityIds.flatMap((row) => {
        const entity =
          row.kind === 'signal' ? signalMap.get(row.id) : draftMap.get(row.id);
        if (!entity) return [];
        const originalSource = postText(
          'post' in entity ? entity.post : entity.activePost,
          viewerId,
          scope.language,
        );
        const targetData = target(entity);
        const source =
          row.kind === 'draft' ||
          (targetData.title !== null && 'status' in entity && entity.status === 'ACTIVE')
            ? originalSource
            : { title: null, excerpt: null, href: null };
        const ownRewards = rewardRows
          .filter(
            (reward) =>
              reward.allocation?.decision.submissionVersion.signal.id === row.id,
          )
          .map((reward) => rewardMap.get(reward.id)!);
        const latestSubmissions =
          'submissions' in entity
            ? entity.submissions.filter(
                (version) => version.version === version.submission.latestVersion,
              )
            : [];
        const rewardState: ActivityEntry['rewardState'] = ownRewards.length
          ? 'confirmed'
          : !latestSubmissions.length
            ? 'notApplicable'
            : latestSubmissions.every(
                  (version) =>
                    version.submission.allocation?.settlement.status === 'FINALIZED' &&
                    version.submission.allocation.awardUnits.isZero(),
                )
              ? 'none'
              : 'pending';
        const canResume =
          row.kind === 'draft' &&
          targetData.href !== null &&
          Boolean(byBout.get(entity.boutId)?.rootPostId) &&
          (!entity.missionId ||
            !byMission.get(entity.missionId)?.activeChoiceVersionId) &&
          byBout.get(entity.boutId)?.status === 'OPEN' &&
          (!entity.missionId || byMission.get(entity.missionId)?.status === 'OPEN');
        return [
          {
            id: row.id,
            kind: row.kind,
            ...source,
            href: row.status === 'withdrawn' ? null : source.href,
            status: row.status,
            updatedAt: row.updatedAt.toISOString(),
            target: targetData,
            resumeHref: canResume ? signalComposePath(entity) : null,
            revisionVersion:
              'revisions' in entity ? (entity.revisions[0]?.version ?? null) : null,
            submissions:
              'submissions' in entity
                ? entity.submissions.map((version) => ({
                    id: version.id,
                    bountyTitle:
                      targetData.title !== null
                        ? localized(
                            version.submission.bounty,
                            'title',
                            version.submission.bounty.title,
                            scope.language,
                          )
                        : null,
                    seasonId: version.submission.seasonId,
                    seasonTitle: bySeason.get(version.submission.seasonId)!.title,
                    version: version.version,
                    revisionVersion: version.signalRevision.version,
                    submittedAt: version.submittedAt.toISOString(),
                    isLatest: version.version === version.submission.latestVersion,
                    decision: decision(version.decisions[0] ?? null, scope.language, now),
                  }))
                : [],
            hasMoreSubmissions:
              '_count' in entity && entity._count.submissions > entity.submissions.length,
            rewardState,
            rewards: ownRewards,
          },
        ];
      });
      signal.throwIfAborted();
      return {
        scope,
        query: { ...query, season: includeAll ? 'all' : (season?.slug ?? null), page },
        seasons,
        season,
        summary: {
          participationCount,
          draftCount: counts.get('draft') ?? 0,
          inProgressCount:
            (counts.get('submitted') ?? 0) + (counts.get('reviewing') ?? 0),
          reviewingCount: counts.get('reviewing') ?? 0,
          confirmedRewardCount,
          rewardTotals: rewardTotals.map((row) => {
            const season = bySeason.get(row.seasonId)!;
            return {
              seasonId: season.id,
              seasonTitle: season.title,
              unitSymbol: season.unitSymbol,
              unitDecimals: season.unitDecimals,
              amountUnits: row.amountUnits,
            };
          }),
        },
        entries,
        rewards: rewardIds.map((row) => rewardMap.get(row.id)!),
        totalCount,
        pageSize: ACTIVITY_PAGE_SIZE,
        hasPreviousPage: page > 1,
        hasNextPage: page * ACTIVITY_PAGE_SIZE < totalCount,
      };
    },
    { isolationLevel: 'RepeatableRead', timeout: 15000 },
  );
}
