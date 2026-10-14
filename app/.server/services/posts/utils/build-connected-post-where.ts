import type { Prisma } from '@prisma/client';

import { buildBlockedAuthorFilter } from './build-blocked-author-filter';
import { buildChannelPostAccessFilter } from './build-channel-post-access-filter';

export type ConnectedPostTarget = {
  postId: string;
  boutId: string | null;
  missionId: string | null;
};
export type ConnectedPostType = 'all' | 'mission' | 'signal' | 'quote';
export type ConnectedPostPolicy = {
  accessiblePostWhere: Prisma.PostWhereInput;
  visibleBoutWhere: Prisma.BoutWhereInput;
  visibleMissionWhere: Prisma.MissionWhereInput;
};

/** Shared visibility for reference cards, their counts, and the connected list. */
export function buildConnectedPostPolicy({
  userId,
  accessibleChannelIds,
  now = new Date(),
}: {
  userId?: string;
  accessibleChannelIds?: string[];
  now?: Date;
} = {}): ConnectedPostPolicy {
  const publicChannelWhere = {
    OR: [
      { channelId: null },
      {
        channel: {
          status: 'ACTIVE' as const,
          visibility: 'PUBLIC' as const,
          linkOnly: false,
          deletedAt: null,
        },
      },
    ],
  };
  const accessiblePostWhere = {
    status: 'PUBLISHED',
    publishedAt: { not: null, lte: now },
    deletedAt: null,
    visibility: 'PUBLIC',
    accessMode: 'FREE',
    document: { isNot: null },
    paywalls: { none: { status: 'ACTIVE' } },
    author: { isActive: true, deletedAt: null },
    AND: [
      buildBlockedAuthorFilter(userId),
      buildChannelPostAccessFilter({ userId, accessibleChannelIds }),
      publicChannelWhere,
    ],
  } satisfies Prisma.PostWhereInput;
  const visibleBoutWhere = {
    status: { in: ['OPEN', 'ARCHIVED'] },
    publishedAt: { not: null, lte: now },
    redactedAt: null,
    ...publicChannelWhere,
    AND: [{ OR: [{ rootPostId: null }, { rootPost: accessiblePostWhere }] }],
  } satisfies Prisma.BoutWhereInput;
  const visibleMissionWhere = {
    status: { in: ['OPEN', 'CLOSED'] },
    publishedAt: { not: null, lte: now },
    redactedAt: null,
    AND: [{ OR: [{ postId: null }, { post: accessiblePostWhere }] }],
  } satisfies Prisma.MissionWhereInput;
  return { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere };
}

export function buildVisibleConnectedSignalWhere({
  visibleBoutWhere,
  visibleMissionWhere,
}: ConnectedPostPolicy): Prisma.SignalWhereInput {
  return {
    status: 'ACTIVE',
    bout: visibleBoutWhere,
    OR: [{ missionId: null }, { mission: visibleMissionWhere }],
  };
}

/** A published post cannot expose a hidden or redacted role attached to it. */
export function buildAccessibleConnectedPostWhere(
  policy: ConnectedPostPolicy,
): Prisma.PostWhereInput {
  const { accessiblePostWhere, visibleBoutWhere, visibleMissionWhere } = policy;
  return {
    AND: [
      accessiblePostWhere,
      {
        AND: [
          {
            OR: [{ boutRoot: { is: null } }, { boutRoot: { is: visibleBoutWhere } }],
          },
          {
            OR: [
              { mission: { is: null } },
              {
                mission: {
                  is: {
                    AND: [visibleMissionWhere, { bout: visibleBoutWhere }],
                  },
                },
              },
            ],
          },
          {
            OR: [
              { signal: { is: null } },
              { signal: { is: buildVisibleConnectedSignalWhere(policy) } },
            ],
          },
        ],
      },
    ],
  };
}

export function buildExplicitConnectedPostWhere({
  postId,
}: ConnectedPostTarget): Prisma.PostWhereInput {
  return { originalPostId: postId, id: { not: postId } };
}

export function buildLegacyConnectedMissionWhere({
  boutId,
  postId,
}: ConnectedPostTarget): Prisma.MissionWhereInput {
  return {
    boutId,
    postId: { not: postId },
    post: { originalPostId: null, signal: { is: null } },
  };
}

export function buildLegacyConnectedSignalWhere({
  boutId,
  missionId,
  postId,
}: ConnectedPostTarget): Prisma.SignalWhereInput {
  return {
    boutId,
    missionId,
    postId: { not: postId },
    post: { originalPostId: null },
  };
}

/** Signal wins over Mission on malformed historical multi-role posts. */
export function buildConnectedPostTypeWhere(
  type: ConnectedPostType,
): Prisma.PostWhereInput {
  if (type === 'signal') return { signal: { isNot: null } };
  if (type === 'mission') return { mission: { isNot: null }, signal: { is: null } };
  if (type === 'quote') return { mission: { is: null }, signal: { is: null } };
  return {};
}

/** Direct incoming references only; an explicit quote never falls back to its role. */
export function buildDirectConnectedPostWhere(
  target: ConnectedPostTarget,
  policy: ConnectedPostPolicy,
  type: ConnectedPostType = 'all',
): Prisma.PostWhereInput {
  return {
    AND: [
      buildAccessibleConnectedPostWhere(policy),
      buildConnectedPostTypeWhere(type),
      {
        OR: [
          buildExplicitConnectedPostWhere(target),
          ...(target.boutId && target.missionId === null
            ? [{ mission: { is: buildLegacyConnectedMissionWhere(target) } }]
            : []),
          ...(target.boutId
            ? [{ signal: { is: buildLegacyConnectedSignalWhere(target) } }]
            : []),
        ],
      },
      { id: { not: target.postId } },
    ],
  };
}
