import type { Prisma, PrismaClient } from '@prisma/client';

import {
  buildAccessibleConnectedPostWhere,
  buildConnectedPostTypeWhere,
  buildExplicitConnectedPostWhere,
  buildLegacyConnectedMissionWhere,
  buildLegacyConnectedSignalWhere,
  buildVisibleConnectedSignalWhere,
  type ConnectedPostPolicy,
  type ConnectedPostTarget,
} from './build-connected-post-where';

export type { ConnectedPostTarget } from './build-connected-post-where';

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
  { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere }: ConnectedPostPolicy,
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
  const legacyTargets = uniqueTargets.filter((target) => target.boutId != null);
  const boutTargets = legacyTargets.filter((target) => target.missionId == null);
  const policy = { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere };
  const visibleSignalWhere = buildVisibleConnectedSignalWhere(policy);
  const accessibleQuoteWhere = buildAccessibleConnectedPostWhere(policy);
  const explicitQuoteWhere = {
    AND: [
      accessibleQuoteWhere,
      {
        OR: uniqueTargets.map(buildExplicitConnectedPostWhere),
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
      explicitCount(buildConnectedPostTypeWhere('mission')),
      explicitCount(buildConnectedPostTypeWhere('signal')),
      boutTargets.length
        ? reader.mission.groupBy({
            by: ['boutId'],
            where: {
              ...visibleMissionWhere,
              bout: visibleBoutWhere,
              AND: [
                {
                  OR: boutTargets.map(buildLegacyConnectedMissionWhere),
                },
                {
                  post: accessibleQuoteWhere,
                },
              ],
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      legacyTargets.length
        ? reader.signal.groupBy({
            by: ['boutId', 'missionId'],
            where: {
              ...visibleSignalWhere,
              AND: [
                {
                  OR: legacyTargets.map(buildLegacyConnectedSignalWhere),
                },
                { post: accessibleQuoteWhere },
              ],
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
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
  for (const target of legacyTargets) {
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
