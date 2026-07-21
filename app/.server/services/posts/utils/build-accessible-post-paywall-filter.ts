import type { Prisma } from '@prisma/client';

function buildScheduleUnlockedCondition(now: Date): Prisma.PostPaywallWhereInput {
  return {
    freeUnlockEnabled: true,
    freeUnlockAt: { lte: now },
  };
}

export function buildAccessiblePostPaywallWhereInput(args: {
  userId?: string;
  now?: Date;
}): Prisma.PostPaywallWhereInput {
  const { userId, now = new Date() } = args;
  const scheduleUnlocked = buildScheduleUnlockedCondition(now);

  if (!userId) {
    return {
      status: {
        not: 'DELETED',
      },
      ...scheduleUnlocked,
    };
  }

  return {
    status: {
      not: 'DELETED',
    },
    OR: [
      {
        post: {
          authorId: userId,
        },
      },
      {
        accesses: {
          some: {
            userId,
            isActive: true,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
        },
      },
      scheduleUnlocked,
    ],
  };
}

export function buildLockedPostPaywallWhereInput(args: {
  userId?: string;
  postIds: string[];
  now?: Date;
}): Prisma.PostPaywallWhereInput {
  const { userId, postIds, now = new Date() } = args;

  if (postIds.length === 0) {
    return {
      id: { in: [] },
    };
  }

  return {
    postId: { in: postIds },
    status: {
      not: 'DELETED',
    },
    NOT: buildAccessiblePostPaywallWhereInput({ userId, now }),
  };
}
