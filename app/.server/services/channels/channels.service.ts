import { ChannelMemberStatus, ChannelStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';

export const getChannelPreviewSelect = () => {
  return {
    id: true,
    slug: true,
    name: true,
    lang: true,
    i18n: true,
    currentAvatar: {
      select: { renderCache: true },
    },
  };
};

export const findChannelsBySlugs = async (slugs: string[]) => {
  const result = await prisma.channel.findMany({
    where: {
      slug: {
        in: slugs,
      },
      status: ChannelStatus.ACTIVE,
    },
    select: getChannelPreviewSelect(),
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
    select: getChannelPreviewSelect(),
  });

  return result;
};
