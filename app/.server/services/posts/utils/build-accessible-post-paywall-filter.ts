import type { Prisma } from '@prisma/client';

export function buildAccessiblePostPaywallWhereInput(args: {
  userId?: string;
}): Prisma.PostPaywallWhereInput {
  const { userId } = args;

  if (!userId) {
    return {
      id: { in: [] },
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
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        },
      },
    ],
  };
}

export function buildLockedPostPaywallWhereInput(args: {
  userId?: string;
  postIds: string[];
}): Prisma.PostPaywallWhereInput {
  const { userId, postIds } = args;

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
    NOT: buildAccessiblePostPaywallWhereInput({ userId }),
  };
}
