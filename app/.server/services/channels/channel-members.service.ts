import { ChannelMemberRole, ChannelMemberStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { InvalidException } from '~/.server/lib/exceptions';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import { OrderBy } from '~/common/constants';

import { userPreviewSelect } from '../users/user.service';
import { channelPreviewSelect } from './channels.service';

export const channelMemberDetailsSelect = {
  id: true,
  channelId: true,
  userId: true,
  channel: {
    select: channelPreviewSelect,
  },
  user: {
    select: userPreviewSelect,
  },
  role: true,
  status: true,
  invitedBy: {
    select: userPreviewSelect,
  },
  reviewedBy: {
    select: userPreviewSelect,
  },
  joinedAt: true,
  reviewedAt: true,
  leftAt: true,
  bannedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface SearchChannelMembersArgs {
  channelId?: string;
  channelSlug?: string;
  memberId?: string;
  roles?: ChannelMemberRole[];
  status?: ChannelMemberStatus;
  keyword?: string;
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string | null;
}

export const searchChannelMembers = async ({
  channelId,
  channelSlug,
  memberId,
  roles,
  status = ChannelMemberStatus.ACTIVE,
  keyword,
  orderBy = OrderBy.DESC,
  limit,
  cursor,
}: SearchChannelMembersArgs) => {
  if (!channelId && !channelSlug) {
    throw new InvalidException(
      'Either channelId or channelSlug must be provided',
      'channelId',
    );
  }

  const keywordTrimmed = keyword?.trim();

  let orderByValue: any;

  switch (orderBy) {
    case OrderBy.ASC:
      orderByValue = [{ createdAt: 'asc' }, { id: 'asc' }];
      break;
    case OrderBy.DESC:
    default:
      orderByValue = [{ createdAt: 'desc' }, { id: 'asc' }];
      break;
  }

  const [result, total] = await Promise.all([
    searchPrisma(prisma.channelMember, {
      where: {
        ...(channelId && { channelId }),
        ...(channelSlug && { channel: { slug: channelSlug } }),
        ...(memberId && { id: memberId }),
        ...(roles?.length && { role: { in: roles } }),
        ...(status && { status }),
        ...(keywordTrimmed && {
          user: {
            OR: [
              { displayName: { contains: keywordTrimmed, mode: 'insensitive' } },
              { handle: { contains: keywordTrimmed, mode: 'insensitive' } },
            ],
          },
        }),
      },
      select: channelMemberDetailsSelect,
      orderBy: orderByValue,
      limit,
      cursor,
    }),
    prisma.channelMember.count({
      where: {
        ...(channelId && { channelId }),
        ...(channelSlug && { channel: { slug: channelSlug } }),
        ...(memberId && { id: memberId }),
        ...(roles?.length && { role: { in: roles } }),
        ...(status && { status }),
        ...(keywordTrimmed && {
          user: {
            OR: [
              { displayName: { contains: keywordTrimmed, mode: 'insensitive' } },
              { handle: { contains: keywordTrimmed, mode: 'insensitive' } },
            ],
          },
        }),
      },
    }),
  ]);

  return sanitizeNsfwPayload({
    total,
    ...result,
  });
};
