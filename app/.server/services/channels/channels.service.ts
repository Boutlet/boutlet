import { ChannelMemberStatus, ChannelStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import type { JoinedChannelPreview } from '~/common/types/data.types';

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
  const result = await prisma.channelMember.findMany({
    where: {
      userId,
      status: ChannelMemberStatus.ACTIVE,
      channel: {
        status: ChannelStatus.ACTIVE,
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      sortOrder: true,
      channel: {
        select: channelPreviewSelect,
      },
    },
  });

  return result.map(
    (member) =>
      ({
        ...member.channel,
        channelMemberId: member.id,
        sortOrder: member.sortOrder,
      }) as unknown as JoinedChannelPreview,
  );
};
