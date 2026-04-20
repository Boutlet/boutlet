import { ChannelStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

export const findChannelsBySlugs = async (slugs: string[]) => {
  const result = await prisma.channel.findMany({
    where: {
      slug: {
        in: slugs,
      },
      status: ChannelStatus.ACTIVE,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      nameI18n: true,
      shortDescription: true,
      shortDescriptionI18n: true,
      description: true,
      descriptionI18n: true,
      kind: true,
      visibility: true,
      joinPolicy: true,
      postingPolicy: true,
      topic: true,
      categories: true,
      tags: true,
      currentAvatar: {
        select: { renderCache: true },
      },
      coverFile: {
        select: { renderCache: true },
      },
      memberCount: true,
      postCount: true,
      followerCount: true,
      trendingScore: true,
      trendingCalculatedAt: true,
      trendingVersion: true,
      lastPostedAt: true,
      createdAt: true,
    },
  });

  return result;
};
