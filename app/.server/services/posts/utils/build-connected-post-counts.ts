import type { Prisma, PrismaClient } from '@prisma/client';

export type ConnectedPostTarget = {
  postId: string;
  boutId: string;
  missionId: string | null;
};

export type ConnectedPostCounts = {
  connectedPostCount: number;
  connectedMissionCount: number;
  connectedSignalCount: number;
};

type Reader = Pick<PrismaClient, 'post' | 'mission' | 'signal'>;

/**
 * Count direct, accessible quote Posts, never the entire Bout tree. Explicit
 * originalPostId wins over legacy Mission/Signal parents. The role-specific
 * counts are disjoint subsets of the total, with Signal winning over Mission
 * when a legacy Post carries both relations, just as the card presenter does.
 * A fixed five grouped reads avoids loading descendant IDs into the feed.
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
): Promise<Map<string, ConnectedPostCounts>> {
  const uniqueTargets = [
    ...new Map(targets.map((target) => [target.postId, target])).values(),
  ];
  const counts = new Map(
    uniqueTargets.map(({ postId }) => [
      postId,
      { connectedPostCount: 0, connectedMissionCount: 0, connectedSignalCount: 0 },
    ]),
  );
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
  const explicitQuoteWhere = {
    AND: [
      accessibleQuoteWhere,
      {
        OR: uniqueTargets.map(({ postId }) => ({
          originalPostId: postId,
          id: { not: postId },
        })),
      },
    ],
  } satisfies Prisma.PostWhereInput;
  const explicitCount = (roleWhere: Prisma.PostWhereInput = {}) =>
    reader.post.groupBy({
      by: ['originalPostId'],
      where: { AND: [explicitQuoteWhere, roleWhere] },
      _count: { _all: true },
    });
  const [explicit, explicitMissions, explicitSignals, missions, signals] =
    await Promise.all([
      explicitCount(),
      explicitCount({ mission: { isNot: null }, signal: { is: null } }),
      explicitCount({ signal: { isNot: null } }),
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
  for (const [rows, key] of [
    [explicit, 'connectedPostCount'],
    [explicitMissions, 'connectedMissionCount'],
    [explicitSignals, 'connectedSignalCount'],
  ] as const)
    for (const row of rows) {
      const count = row.originalPostId ? counts.get(row.originalPostId) : undefined;
      if (count) count[key] = row._count._all;
    }
  const missionsByBout = new Map(missions.map((row) => [row.boutId, row._count._all]));
  const signalsByTarget = new Map(
    signals.map((row) => [`${row.boutId}:${row.missionId ?? ''}`, row._count._all]),
  );
  for (const target of uniqueTargets) {
    const count = counts.get(target.postId)!;
    const missionCount =
      target.missionId == null ? (missionsByBout.get(target.boutId) ?? 0) : 0;
    const signalCount =
      signalsByTarget.get(`${target.boutId}:${target.missionId ?? ''}`) ?? 0;
    count.connectedPostCount += missionCount + signalCount;
    count.connectedMissionCount += missionCount;
    count.connectedSignalCount += signalCount;
  }
  return counts;
}
