import type { Prisma, PrismaClient } from '@prisma/client';

export type ConnectedPostTarget = {
  postId: string;
  boutId: string;
  missionId: string | null;
};

type Reader = Pick<PrismaClient, 'post' | 'mission' | 'signal'>;

/**
 * Count direct, accessible quote Posts, never the entire Bout tree. Explicit
 * originalPostId wins over legacy Mission/Signal parents, so the three disjoint
 * aggregates count each Post once without loading descendant IDs into the feed.
 */
export async function buildConnectedPostCounts(
  reader: Reader,
  targets: ConnectedPostTarget[],
  {
    accessiblePostWhere,
    visibleBoutWhere,
    visibleMissionWhere,
  }: {
    accessiblePostWhere: Prisma.PostWhereInput;
    visibleBoutWhere: Prisma.BoutWhereInput;
    visibleMissionWhere: Prisma.MissionWhereInput;
  },
): Promise<Map<string, number>> {
  const uniqueTargets = [
    ...new Map(targets.map((target) => [target.postId, target])).values(),
  ];
  const counts = new Map(uniqueTargets.map(({ postId }) => [postId, 0]));
  if (!uniqueTargets.length) return counts;
  const boutTargets = uniqueTargets.filter((target) => target.missionId == null);
  const visibleSignalWhere = {
    status: 'ACTIVE',
    bout: visibleBoutWhere,
    OR: [{ missionId: null }, { mission: visibleMissionWhere }],
  } satisfies Prisma.SignalWhereInput;
  // A published Post must not reveal an unpublished or redacted V2 attachment.
  const visibleRoleWhere = {
    AND: [
      { OR: [{ boutRoot: { is: null } }, { boutRoot: { is: visibleBoutWhere } }] },
      {
        OR: [
          { mission: { is: null } },
          { mission: { is: { AND: [visibleMissionWhere, { bout: visibleBoutWhere }] } } },
        ],
      },
      { OR: [{ signal: { is: null } }, { signal: { is: visibleSignalWhere } }] },
    ],
  } satisfies Prisma.PostWhereInput;
  const accessibleQuoteWhere = {
    AND: [accessiblePostWhere, visibleRoleWhere],
  } satisfies Prisma.PostWhereInput;
  const [explicit, missions, signals] = await Promise.all([
    reader.post.groupBy({
      by: ['originalPostId'],
      where: {
        AND: [
          accessibleQuoteWhere,
          {
            OR: uniqueTargets.map(({ postId }) => ({
              originalPostId: postId,
              id: { not: postId },
            })),
          },
        ],
      },
      _count: { _all: true },
    }),
    boutTargets.length
      ? reader.mission.groupBy({
          by: ['boutId'],
          where: {
            ...visibleMissionWhere,
            bout: visibleBoutWhere,
            AND: [
              {
                OR: boutTargets.map(({ boutId, postId }) => ({
                  boutId,
                  postId: { not: postId },
                })),
              },
              {
                post: {
                  AND: [
                    accessibleQuoteWhere,
                    { originalPostId: null, signal: { is: null } },
                  ],
                },
              },
            ],
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    reader.signal.groupBy({
      by: ['boutId', 'missionId'],
      where: {
        ...visibleSignalWhere,
        AND: [
          {
            OR: uniqueTargets.map(({ boutId, missionId, postId }) => ({
              boutId,
              missionId,
              postId: { not: postId },
            })),
          },
          { post: { AND: [accessibleQuoteWhere, { originalPostId: null }] } },
        ],
      },
      _count: { _all: true },
    }),
  ]);
  for (const row of explicit) {
    if (row.originalPostId && counts.has(row.originalPostId))
      counts.set(row.originalPostId, row._count._all);
  }
  const missionsByBout = new Map(missions.map((row) => [row.boutId, row._count._all]));
  const signalsByTarget = new Map(
    signals.map((row) => [`${row.boutId}:${row.missionId ?? ''}`, row._count._all]),
  );
  for (const target of uniqueTargets)
    counts.set(
      target.postId,
      (counts.get(target.postId) ?? 0) +
        (target.missionId == null ? (missionsByBout.get(target.boutId) ?? 0) : 0) +
        (signalsByTarget.get(`${target.boutId}:${target.missionId ?? ''}`) ?? 0),
    );
  return counts;
}
