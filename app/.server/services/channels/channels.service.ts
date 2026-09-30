import { ChannelMemberStatus, ChannelStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import type { JoinedChannelPreview } from '~/common/types/data.types';

export const channelPreviewSelect = {
  id: true,
  slug: true,
  name: true,
  lang: true,
  i18n: true,
  currentAvatar: { select: { fileId: true, renderCache: true } },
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

  return sanitizeNsfwPayload(result);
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

  return sanitizeNsfwPayload(
    result.map(
      (member) =>
        ({
          ...member.channel,
          channelMemberId: member.id,
          sortOrder: member.sortOrder,
        }) as unknown as JoinedChannelPreview,
    ),
  );
};
