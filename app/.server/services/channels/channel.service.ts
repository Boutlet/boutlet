import { PostStatus, PostVisibility } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { getNowUtc } from '~/.server/lib/utils';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';

export const getChannelSelect = (memberId?: string, postCountSince?: Date) => {
  const now = getNowUtc();
  const since24h = now.subtract(24, 'hour');
  const countSince = postCountSince ?? since24h.toDate();

  return {
    id: true,
    slug: true,
    name: true,
    shortDescription: true,
    description: true,
    kind: true,
    status: true,
    visibility: true,
    joinPolicy: true,
    postingPolicy: true,
    commentPolicy: true,
    topic: true,
    categories: true,
    tags: true,
    lang: true,
    i18n: true,
    currentAvatar: {
      select: { fileId: true, renderCache: true },
    },
    coverFile: {
      select: { id: true, renderCache: true },
    },
    ...(memberId && {
      members: {
        where: {
          userId: memberId,
        },
        select: {
          role: true,
          status: true,
          joinedAt: true,
        },
      },
    }),
    memberCount: true,
    postCount: true,
    followerCount: true,
    trendingScore: true,
    trendingCalculatedAt: true,
    trendingVersion: true,
    lastPostedAt: true,
    createdAt: true,
    _count: {
      select: {
        posts: {
          where: {
            status: PostStatus.PUBLISHED,
            publishedAt: {
              gte: countSince,
              lte: now.toDate(),
            },
            visibility: {
              in: [PostVisibility.PUBLIC, PostVisibility.UNLISTED],
            },
          },
        },
      },
    },
  };
};

export const findChannelById = async (channelId: string, memberId?: string) => {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: getChannelSelect(memberId),
  });

  return sanitizeNsfwPayload({
    ...channel,
    recentPostCount: channel?._count?.posts ?? 0,
    _count: undefined,
  });
};

export const findChannelBySlug = async (slug: string, memberId?: string) => {
  const channel = await prisma.channel.findUnique({
    where: { slug },
    select: getChannelSelect(memberId),
  });

  return sanitizeNsfwPayload({
    ...channel,
    recentPostCount: channel?._count?.posts ?? 0,
    _count: undefined,
  });
};
