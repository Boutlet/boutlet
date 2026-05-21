import { ChannelMemberStatus, ChannelStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

export const channelPreviewSelect = {
  id: true,
  slug: true,
  name: true,
  lang: true,
  i18n: true,
  currentAvatar: { select: { renderCache: true } },
} as const;

export const findChannelsBySlugs = async (slugs: string[]) => {
  const result = await prisma.channel.findMany({
    where: {
      slug: {
        in: slugs,
      },
      status: ChannelStatus.ACTIVE,
    },
    select: channelPreviewSelect,
  });

  return result;
};

export const findChannelsByJoinedMember = async (userId: string) => {
  const result = await prisma.channel.findMany({
    where: {
      members: {
        some: {
          userId,
          status: ChannelMemberStatus.ACTIVE,
        },
      },
      status: ChannelStatus.ACTIVE,
    },
    select: channelPreviewSelect,
  });

  return result;
};
