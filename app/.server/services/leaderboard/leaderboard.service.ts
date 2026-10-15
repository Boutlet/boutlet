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
) {
  return Prisma.sql`
    WITH effective_rewards AS (
      SELECT r."beneficiaryActorId", r."contributionIdentityId", b."boutId",
        r."amountUnits" + COALESCE(adjustments.delta, 0) AS amount
      FROM rewards r
      JOIN season_participants p ON p.id = r."participantId"
        AND p."seasonId" = r."seasonId"
        AND p."responsibleActorId" = r."beneficiaryActorId"
      JOIN bounty_allocations ba ON ba.id = r."allocationId"
        AND ba."seasonId" = r."seasonId" AND ba."participantId" = r."participantId"
      JOIN bounties b ON b.id = ba."bountyId" AND b."seasonId" = r."seasonId"
      LEFT JOIN LATERAL (
        SELECT SUM(a."deltaUnits") AS delta
        FROM reward_adjustments a
        WHERE a."rewardId" = r.id AND a.status = 'APPLIED' AND a.kind = 'ENTITLEMENT'
      ) adjustments ON true
      WHERE r."seasonId" = ${seasonId} AND r.status = 'FINALIZED'
        AND r."sourceKind" = 'CONTRIBUTION' AND r."contributionIdentityId" IS NOT NULL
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
        rankingQuery(season.id, scope.viewerId, normalizedQuery),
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
