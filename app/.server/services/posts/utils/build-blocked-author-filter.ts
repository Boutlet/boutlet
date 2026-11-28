import type { Prisma } from '@prisma/client';

/** Apply before pagination, including bookmark and pin relation queries. */
export function buildBlockedAuthorFilter(
  userId?: string,
  excludeBlockedUsers = true,
): Prisma.PostWhereInput {
  if (!userId || !excludeBlockedUsers) return {};
  return {
    OR: [{ authorId: null }, { author: { blockedBy: { none: { blockerId: userId } } } }],
  };
}
