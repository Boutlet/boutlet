import { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import type {
  LeaderboardEntry,
  LeaderboardPageData,
  LeaderboardQuery,
  LeaderboardSeason,
} from '~/lib/leaderboard/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

const PAGE_SIZE = 25;
const NEARBY_SIZE = 5;
const PUBLIC_SEASON_STATUSES = [
  'SCHEDULED',
  'ACTIVE',
  'REVIEWING',
  'FINALIZED',
  'ARCHIVED',
] as const;

export class LeaderboardSeasonNotFoundError extends Error {
  constructor() {
    super('Leaderboard season not found');
    this.name = 'LeaderboardSeasonNotFoundError';
  }
}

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

const profileSelect = {
  id: true,
  handle: true,
  displayName: true,
  currentAvatar: {
    select: {
      status: true,
      isPublic: true,
      deletedAt: true,
      renderCache: true,
      file: {
        select: {
          status: true,
          visibility: true,
          deletedAt: true,
          nsfwStatus: true,
          key: true,
          renderCache: true,
          blurhash: true,
        },
      },
    },
  },
} as const satisfies Prisma.UserSelect;

type Profile = Prisma.UserGetPayload<{ select: typeof profileSelect }>;
type RankRow = {
  kind: 'entry' | 'self' | 'summary';
  userId: string | null;
  rank: bigint | null;
  position: bigint | null;
  tied: boolean | null;
  amountUnits: string | null;
  contributionCount: bigint | null;
  boutCount: bigint | null;
  totalParticipants: bigint | null;
};

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function protectedPath(value: string): boolean {
  try {
    return decodeURIComponent(decodeURIComponent(value))
      .replace(/\\/g, '/')
      .split('/')
      .some((part) => ['private', 'protected'].includes(part.toLowerCase()));
  } catch {
    return true;
  }
}

function publicMediaUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      protectedPath(url.pathname) ||
      [...url.searchParams.keys()].some((key) =>
        /^(?:x-amz-|x-goog-|signature$|sig$|policy$|key-pair-id$|expires$|token$|access_token$|authorization$)/i.test(
          key,
        ),
      )
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

function avatar(
  profile: Profile,
): Pick<LeaderboardEntry['user'], 'avatarUrl' | 'avatarBlurhash'> {
  const empty = { avatarUrl: null, avatarBlurhash: null };
  const image = profile.currentAvatar;
  const file = image?.file;
  const cache = object(image?.renderCache);
  const fileCache = object(file?.renderCache);
  // Authoritative file state is read in the same snapshot as the profile. A stale
  // public render cache must never reveal a deleted, private or blocked file.
  if (
    !image ||
    image.status !== 'READY' ||
    !image.isPublic ||
    image.deletedAt ||
    !file ||
    file.status !== 'READY' ||
    file.deletedAt ||
    !['PUBLIC', 'UNLISTED'].includes(file.visibility) ||
    file.nsfwStatus === 'BLOCKED' ||
    protectedPath(file.key) ||
    [cache, fileCache].some(
      (value) => value?.nsfwStatus === 'BLOCKED' || value?.blockedReason === 'NSFW',
    )
  )
    return empty;
  const variants = object(cache?.derivatives);
  for (const candidate of [variants?.xs, variants?.sm, variants?.md, cache?.original]) {
    const variant = object(candidate);
    if (typeof variant?.key === 'string' && protectedPath(variant.key)) continue;
    const url = publicMediaUrl(variant?.url);
    if (!url) continue;
    const hash = object(cache?.original)?.blurhash ?? file.blurhash;
    return {
      avatarUrl: url,
      avatarBlurhash: typeof hash === 'string' && hash.length <= 120 ? hash : null,
    };
  }
  return empty;
}

function safeCount(value: bigint | number | null): number {
  const result = Number(value ?? 0);
  if (!Number.isSafeInteger(result) || result < 0)
    throw new Error('Invalid leaderboard count');
  return result;
}

function abort(signal: AbortSignal): void {
  if (signal.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

/** All ranking is calculated before any viewer filtering. Claims and funding
 * legs are deliberately absent: multiple payout environments share one reward. */
function rankingQuery(
  seasonId: string,
  viewerId: string | null,
  query: LeaderboardQuery,
  now: Date,
) {
  return Prisma.sql`
    WITH RECURSIVE ledger_amounts AS (
      SELECT r.*, COALESCE(adjustments.delta, 0) AS entitlement_delta,
        COALESCE(adjustments.positive_delta, 0) AS positive_entitlement_delta
      FROM rewards r
      LEFT JOIN LATERAL (
        SELECT SUM(a."deltaUnits") AS delta,
          SUM(GREATEST(a."deltaUnits", 0)) AS positive_delta
        FROM reward_adjustments a
        WHERE a."rewardId" = r.id AND a.status = 'APPLIED' AND a.kind = 'ENTITLEMENT'
      ) adjustments ON true
      WHERE r."seasonId" = ${seasonId}
    ), effective_finalized_rewards AS (
      SELECT r."beneficiaryActorId", r."contributionIdentityId", b."boutId",
        r."amountUnits" + r.entitlement_delta AS amount
      FROM ledger_amounts r
      JOIN season_participants p ON p.id = r."participantId"
        AND p."seasonId" = r."seasonId"
        AND p."responsibleActorId" = r."beneficiaryActorId"
      JOIN bounty_allocations ba ON ba.id = r."allocationId"
        AND ba."seasonId" = r."seasonId" AND ba."participantId" = r."participantId"
      JOIN bounties b ON b.id = ba."bountyId" AND b."seasonId" = r."seasonId"
      WHERE r."seasonId" = ${seasonId} AND r.status = 'FINALIZED'
        AND r."sourceKind" = 'CONTRIBUTION' AND r."contributionIdentityId" IS NOT NULL
    ), participant_allocated AS (
      -- Settlement never reopens a participant's cap after a negative correction.
      SELECT "participantId", SUM("amountUnits" + positive_entitlement_delta) AS used
      FROM ledger_amounts WHERE status <> 'VOID' GROUP BY "participantId"
    ), reviewed_candidates AS (
      SELECT submission.id AS "submissionId", submission."participantId",
        version."beneficiaryActorId", decision."contributionIdentityId", bounty."boutId",
        bounty.id AS "bountyId", bounty."reviewsCloseAt", submission."submittedAt",
        bounty."authorBudgetUnits", policy."minimumScoreBps",
        season_policy."participantCapUnits", COALESCE(allocated.used, 0) AS used,
        COALESCE(decision."proposedAwardUnits",
          DIV(bounty."maxAwardUnits" * decision."scoreBps", 10000)) AS base,
        ROW_NUMBER() OVER (PARTITION BY decision."contributionIdentityId"
          ORDER BY bounty."reviewsCloseAt", submission."submittedAt", submission.id) AS identity_position
      FROM bounties bounty
      JOIN bounty_policy_versions policy ON policy.id = bounty."activePolicyVersionId"
        AND policy."bountyId" = bounty.id AND policy."seasonId" = bounty."seasonId"
      JOIN season_policy_versions season_policy ON season_policy.id = policy."seasonPolicyVersionId"
        AND season_policy."seasonId" = bounty."seasonId"
      JOIN bounty_submissions submission ON submission."bountyId" = bounty.id
        AND submission."seasonId" = bounty."seasonId" AND submission."boutId" = bounty."boutId"
      JOIN bounty_submission_versions version ON version."submissionId" = submission.id
        AND version.version = submission."latestVersion"
        AND version."policyVersionId" = policy.id
        AND version."policyHashSnapshot" = policy."policyHash"
        AND (version."acceptedPolicyHash" IS NULL OR version."acceptedPolicyHash" = policy."policyHash")
        AND version."missionIdSnapshot" IS NOT DISTINCT FROM bounty."missionId"
      -- Select the newest decision first: a new rejection must not resurrect an
      -- older acceptance. Published administrator decisions, not LLM runs, are
      -- the approval boundary; their immutable policy was checked when approved.
      JOIN LATERAL (
        SELECT latest.* FROM evaluation_decisions latest
        WHERE latest."submissionId" = submission.id
        ORDER BY latest.version DESC LIMIT 1
      ) decision ON decision."submissionVersionId" = version.id
        AND decision."evaluatedSignalRevisionId" = version."signalRevisionId"
      JOIN signal_revisions revision ON revision.id = version."signalRevisionId"
      JOIN contribution_identities identity ON identity.id = decision."contributionIdentityId"
        AND identity.status = 'CONFIRMED' AND identity."mergedIntoId" IS NULL
        AND identity."redactedAt" IS NULL AND identity."originRevisionId" = revision.id
      JOIN season_participants participant ON participant.id = submission."participantId"
        AND participant."seasonId" = bounty."seasonId"
        AND participant."responsibleActorId" = version."beneficiaryActorId"
      JOIN bout_actors responsible ON responsible.id = participant."responsibleActorId"
      JOIN users responsible_user ON responsible_user.id = responsible."userId"
      JOIN bout_actors author ON author.id = version."authorActorId"
      LEFT JOIN bout_actor_ownerships ownership ON ownership.id = version."ownershipId"
        AND ownership."agentActorId" = author.id
        AND ownership."responsibleActorId" = version."beneficiaryActorId"
      LEFT JOIN participant_allocated allocated ON allocated."participantId" = participant.id
      WHERE bounty."seasonId" = ${seasonId}
        AND bounty.status IN ('OPEN', 'REVIEWING', 'FINALIZING')
        AND bounty."submissionsCloseAt" <= ${now}::timestamptz
        AND bounty."reviewsCloseAt" <= ${now}::timestamptz
        AND NOT EXISTS (SELECT 1 FROM bounty_settlements settled WHERE settled."bountyId" = bounty.id)
        AND NOT EXISTS (SELECT 1 FROM bounty_allocations allocation WHERE allocation."submissionId" = submission.id)
        AND submission.status IN ('PROVISIONAL', 'APPEALED', 'ACCEPTED')
        AND submission."withdrawnAt" IS NULL AND revision."redactedAt" IS NULL
        AND decision.stage IN ('PROVISIONAL', 'FINAL') AND decision.verdict = 'ACCEPTED'
        AND decision."publishedAt" <= ${now}::timestamptz AND decision."redactedAt" IS NULL
        AND decision."scoreBps" BETWEEN policy."minimumScoreBps" AND 10000
        AND (decision."proposedAwardUnits" IS NULL OR decision."proposedAwardUnits" BETWEEN 0 AND bounty."maxAwardUnits")
        AND participant."eligibilityStatus" NOT IN ('EXCLUDED', 'SUSPENDED')
        AND responsible.kind = 'HUMAN' AND responsible."isActive" = true
        AND responsible."deactivatedAt" IS NULL AND responsible_user.kind = 'HUMAN'
        AND responsible_user."isActive" = true AND responsible_user."deletedAt" IS NULL
        AND author."isActive" = true AND author."deactivatedAt" IS NULL
        AND ((author.kind = 'HUMAN' AND author.id = version."beneficiaryActorId")
          OR (author.kind = 'AGENT' AND ownership.status IN ('ACCEPTED', 'ENDED')
            AND ownership."acceptedAt" <= version."submittedAt"
            AND ownership."effectiveFrom" <= version."submittedAt"
            AND (ownership."effectiveUntil" IS NULL OR ownership."effectiveUntil" > version."submittedAt")))
        AND policy."publishedAt" <= ${now}::timestamptz
        AND season_policy."publishedAt" <= ${now}::timestamptz
        AND policy."formulaVersion" = 'score-pro-rata-v1'
        AND policy."outcomeUse" <> 'RUBRIC' AND policy."requireEventCommitment" = false
        -- Match the supported settlement calculator's budget policy. This read
        -- projection never creates a payable Reward or bypasses final settlement.
        AND bounty.kind = 'OFFICIAL' AND bounty."fundingKind" = 'PLATFORM_MINT'
        AND bounty."awardEnvironment" = 'MAINNET' AND bounty."curationEnabled" = false
        AND bounty."curatorShareBps" = 0 AND bounty."curatorBudgetUnits" = 0
        AND bounty."authorBudgetUnits" = bounty."budgetUnits"
        AND bounty."budgetUnits" >= 0 AND bounty."maxAwardUnits" BETWEEN 0 AND bounty."budgetUnits"
        AND policy."minimumScoreBps" BETWEEN 0 AND 10000
        AND policy."budgetUnitsSnapshot" = bounty."budgetUnits"
        AND policy."authorBudgetUnitsSnapshot" = bounty."authorBudgetUnits"
        AND policy."maxAwardUnitsSnapshot" = bounty."maxAwardUnits"
        AND policy."curatorBudgetUnitsSnapshot" = 0 AND policy."curatorShareBpsSnapshot" = 0
        AND policy."curationEnabledSnapshot" = false
        AND policy."fundingKindSnapshot" = bounty."fundingKind"
        AND policy."awardEnvironmentSnapshot" = bounty."awardEnvironment"
        AND policy."missionIdSnapshot" IS NOT DISTINCT FROM bounty."missionId"
        AND season_policy."supportCurationEnabled" = false
        AND season_policy."userFundedBountiesEnabled" = false
        AND season_policy."officialCuratorShareBps" = 0
    ), candidate_identity_family AS (
      -- Only traverse identities relevant to this season's reviewed candidates.
      -- A held/void reward, including one on a merged alias, still owns the identity.
      SELECT identity.id, identity.id AS root
      FROM contribution_identities identity
      WHERE identity.id IN (SELECT "contributionIdentityId" FROM reviewed_candidates)
      UNION
      SELECT child.id, parent.root FROM contribution_identities child
      JOIN candidate_identity_family parent ON child."mergedIntoId" = parent.id
    ), reviewed_bases AS (
      SELECT candidate.*, SUM(base) OVER (PARTITION BY "bountyId") AS total_base
      FROM reviewed_candidates candidate WHERE identity_position = 1
        AND NOT EXISTS (
          SELECT 1 FROM candidate_identity_family family
          JOIN rewards reward ON reward."contributionIdentityId" = family.id
          WHERE family.root = candidate."contributionIdentityId"
        )
    ), reviewed_scaled AS (
      -- The same score fallback, budget pro-rata and downward rounding as
      -- computeAdminBoutSettlement; capped/rounding remainders are not redistributed.
      SELECT *, DIV(base * "authorBudgetUnits",
        GREATEST(1, total_base, "authorBudgetUnits")) AS scaled,
        ROW_NUMBER() OVER (PARTITION BY "participantId"
          ORDER BY "reviewsCloseAt", "submittedAt", "submissionId") AS participant_position
      FROM reviewed_bases
    ), reviewed_capped AS (
      SELECT scaled.*, LEAST(scaled.scaled,
        GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used, scaled.scaled))) AS amount,
        LEAST(scaled.scaled,
          GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used, scaled.scaled))) AS projected_used
      FROM reviewed_scaled scaled WHERE participant_position = 1
      UNION ALL
      SELECT scaled.*, LEAST(scaled.scaled,
        GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used - previous.projected_used, scaled.scaled))) AS amount,
        previous.projected_used + LEAST(scaled.scaled,
          GREATEST(0, COALESCE(scaled."participantCapUnits" - scaled.used - previous.projected_used, scaled.scaled))) AS projected_used
      FROM reviewed_scaled scaled
      JOIN reviewed_capped previous ON previous."participantId" = scaled."participantId"
        AND scaled.participant_position = previous.participant_position + 1
    ), effective_rewards AS (
      SELECT "beneficiaryActorId", "contributionIdentityId", "boutId", amount
      FROM effective_finalized_rewards
      UNION ALL
      SELECT "beneficiaryActorId", "contributionIdentityId", "boutId", amount
      FROM reviewed_capped
    ), totals AS (
      SELECT u.id AS "userId", actor.id AS "actorId", SUM(er.amount) AS amount,
        COUNT(DISTINCT er."contributionIdentityId") AS "contributionCount",
        COUNT(DISTINCT er."boutId") AS "boutCount"
      FROM effective_rewards er
      JOIN bout_actors actor ON actor.id = er."beneficiaryActorId"
      JOIN users u ON u.id = actor."userId"
      WHERE er.amount > 0 AND actor.kind = 'HUMAN' AND actor."isActive" = true
        AND actor."deactivatedAt" IS NULL AND actor.affiliation <> 'PLATFORM'
        AND u.kind = 'HUMAN' AND u."isActive" = true AND u."deletedAt" IS NULL
      GROUP BY u.id, actor.id
    ), ranked AS (
      SELECT *, RANK() OVER (ORDER BY amount DESC) AS rank,
        ROW_NUMBER() OVER (ORDER BY amount DESC, "actorId" ASC) AS position,
        COUNT(*) OVER (PARTITION BY amount) > 1 AS tied
      FROM totals
    ), bounds AS (
      SELECT COUNT(*) AS total,
        LEAST(${query.page}::bigint, GREATEST(1, (COUNT(*) + ${PAGE_SIZE - 1}) / ${PAGE_SIZE})) AS page,
        GREATEST(1, LEAST(
          COALESCE((SELECT position FROM ranked WHERE "userId" = ${viewerId}::text), 1) - 2,
          COUNT(*) - ${NEARBY_SIZE - 1}
        )) AS nearby_start
      FROM ranked
    )
    SELECT 'entry' AS kind, r."userId", r.rank, r.position, r.tied,
      r.amount::text AS "amountUnits", r."contributionCount", r."boutCount",
      NULL::bigint AS "totalParticipants"
    FROM ranked r CROSS JOIN bounds b
    WHERE (${query.view} = 'all' AND r.position > (b.page - 1) * ${PAGE_SIZE}
      AND r.position <= b.page * ${PAGE_SIZE})
      OR (${query.view} = 'nearby' AND EXISTS (SELECT 1 FROM ranked WHERE "userId" = ${viewerId}::text)
        AND r.position BETWEEN b.nearby_start AND b.nearby_start + ${NEARBY_SIZE - 1})
    UNION ALL
    SELECT 'self', "userId", rank, position, tied, amount::text, "contributionCount", "boutCount", NULL::bigint
    FROM ranked WHERE "userId" = ${viewerId}::text
    UNION ALL
    SELECT 'summary', NULL, NULL::bigint, NULL::bigint, NULL::boolean, NULL,
      NULL::bigint, NULL::bigint, total FROM bounds
  `;
}

export async function loadLeaderboardData({
  scope,
  query,
  signal,
  now = new Date(),
}: {
  scope: HomePostsScope;
  query: LeaderboardQuery;
  signal: AbortSignal;
  now?: Date;
}): Promise<LeaderboardPageData> {
  abort(signal);
  const normalizedQuery = {
    ...query,
    page: Number.isSafeInteger(query.page) && query.page > 0 ? query.page : 1,
  };
  return prisma.$transaction(
    async (tx) => {
      abort(signal);
      const seasonRows = await tx.season.findMany({
        where: {
          status: { in: [...PUBLIC_SEASON_STATUSES] },
          policies: { some: { publishedAt: { lte: now } } },
        },
        select: seasonSelect,
        orderBy: [{ ordinal: 'desc' }, { id: 'asc' }],
      });
      abort(signal);
      const seasons: LeaderboardSeason[] = seasonRows.map((row) => {
        const title = object(object(row.i18n)?.title)?.[
          scope.language.toLowerCase().split('-')[0]
        ];
        const stale =
          row.lastEditedAt &&
          (!row.lastLocalizedAt || row.lastEditedAt > row.lastLocalizedAt);
        return {
          id: row.id,
          slug: row.slug,
          title:
            !stale && typeof title === 'string' && title.trim()
              ? title.trim()
              : row.title,
          status: row.status as LeaderboardSeason['status'],
          unitSymbol: row.unitSymbol,
          unitDecimals: row.unitDecimals,
          startsAt: row.startsAt.toISOString(),
          submissionsEndAt: row.submissionsEndAt.toISOString(),
        };
      });
      const season = normalizedQuery.season
        ? (seasons.find((row) => row.slug === normalizedQuery.season) ?? null)
        : (seasons.find((row) => row.status === 'ACTIVE' || row.status === 'REVIEWING') ??
          seasons[0] ??
          null);
      if (normalizedQuery.season && !season) throw new LeaderboardSeasonNotFoundError();
      const pageSize = normalizedQuery.view === 'nearby' ? NEARBY_SIZE : PAGE_SIZE;
      if (!season)
        return {
          scope,
          query: { ...normalizedQuery, page: 1 },
          seasons,
          season: null,
          entries: [],
          myEntry: null,
          totalParticipants: 0,
          pageSize,
          hasPreviousPage: false,
          hasNextPage: false,
          asOf: now.toISOString(),
        };
      const rows = await tx.$queryRaw<RankRow[]>(
        rankingQuery(season.id, scope.viewerId, normalizedQuery, now),
      );
      abort(signal);
      const totalParticipants = safeCount(
        rows.find((row) => row.kind === 'summary')?.totalParticipants ?? 0n,
      );
      const ids = [...new Set(rows.flatMap((row) => (row.userId ? [row.userId] : [])))];
      const profiles = ids.length
        ? await tx.user.findMany({
            where: { id: { in: ids }, isActive: true, deletedAt: null },
            select: profileSelect,
          })
        : [];
      abort(signal);
      const byId = new Map(profiles.map((profile) => [profile.id, profile]));
      function entry(row: RankRow): LeaderboardEntry {
        const profile = row.userId ? byId.get(row.userId) : undefined;
        if (!profile || !row.amountUnits || !/^\d+$/.test(row.amountUnits))
          throw new Error('Invalid leaderboard snapshot');
        return {
          rank: safeCount(row.rank),
          position: safeCount(row.position),
          tied: row.tied === true,
          user: {
            id: profile.id,
            handle: profile.handle,
            displayName: profile.displayName,
            ...avatar(profile),
          },
          amountUnits: row.amountUnits,
          contributionCount: safeCount(row.contributionCount),
          boutCount: safeCount(row.boutCount),
        };
      }
      const entries = rows
        .filter((row) => row.kind === 'entry')
        .map(entry)
        .sort((a, b) => a.position - b.position);
      const ownRow = rows.find((row) => row.kind === 'self');
      const page =
        normalizedQuery.view === 'nearby'
          ? 1
          : Math.min(
              normalizedQuery.page,
              Math.max(1, Math.ceil(totalParticipants / PAGE_SIZE)),
            );
      return {
        scope,
        query: { ...normalizedQuery, page },
        seasons,
        season,
        entries,
        myEntry: ownRow ? entry(ownRow) : null,
        totalParticipants,
        pageSize,
        hasPreviousPage: normalizedQuery.view === 'all' && page > 1,
        hasNextPage:
          normalizedQuery.view === 'all' && page * PAGE_SIZE < totalParticipants,
        asOf: now.toISOString(),
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}
