import {
  ChannelMemberStatus,
  ChannelVisibility,
  PostVisibility,
  type Prisma,
} from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

const RESTRICTED_CHANNEL_VISIBILITIES = [
  ChannelVisibility.PRIVATE,
  ChannelVisibility.SYSTEM,
] as const;

/** 목록 조회의 unrestrictedChannelPost 조건과 동일 */
export function isPubliclyAccessibleChannelPost(post: {
  channelId?: string | null;
  visibility: PostVisibility;
  channel?: { visibility: ChannelVisibility } | null;
}): boolean {
  if (!post.channelId) return true;
  if (post.visibility === PostVisibility.PRIVATE) return false;

  return post.channel?.visibility !== ChannelVisibility.PRIVATE;
}

export function isRestrictedChannelPost(post: {
  channelId?: string | null;
  visibility: PostVisibility;
  channel?: { visibility: ChannelVisibility } | null;
}): boolean {
  if (!post.channelId) return false;
  return !isPubliclyAccessibleChannelPost(post);
}

export async function canAccessRestrictedChannelPost(args: {
  post: { authorId?: string | null; channelId?: string | null };
  userId?: string;
}): Promise<boolean> {
  const { post, userId } = args;
  if (!userId) return false;
  if (post.authorId === userId) return true;
  if (!post.channelId) return false;

  const membership = await prisma.channelMember.findUnique({
    where: {
      channelId_userId: {
        channelId: post.channelId,
        userId,
      },
    },
    select: { status: true },
  });

  return membership?.status === ChannelMemberStatus.ACTIVE;
}

export function buildChannelPostAccessFilter(args: {
  userId?: string;
  accessibleChannelIds?: string[];
}): Prisma.PostWhereInput {
  const { userId, accessibleChannelIds } = args;

  const restrictedChannelPost: Prisma.PostWhereInput = {
    channelId: { not: null },
    OR: [
      { visibility: PostVisibility.PRIVATE },
      {
        channel: {
          visibility: { in: [...RESTRICTED_CHANNEL_VISIBILITIES] },
        },
      },
    ],
  };

  const unrestrictedChannelPost: Prisma.PostWhereInput = {
    channelId: { not: null },
    visibility: { not: PostVisibility.PRIVATE },
    channel: { visibility: { not: ChannelVisibility.PRIVATE } },
  };

  if (!userId) {
    return {
      OR: [{ channelId: null }, unrestrictedChannelPost],
    };
  }

  return {
    OR: [
      { channelId: null },
      unrestrictedChannelPost,
      {
        AND: [
          restrictedChannelPost,
          {
            OR: [{ authorId: userId }, { channelId: { in: accessibleChannelIds ?? [] } }],
          },
        ],
      },
    ],
  };
}
