import type { NotificationType } from '@prisma/client';

import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException } from '~/.server/lib/exceptions';

interface FindNotificationsArgs {
  recipientId?: string;
  actorId?: string;
  type?: NotificationType;
  offset?: number;
  limit?: number;
  orderBy?: 'asc' | 'desc';
  isRead?: boolean;
  socialId?: string;
  commentId?: string;
}

export const findNotifications = async ({
  recipientId,
  actorId,
  type,
  offset = 0,
  limit = 20,
  orderBy = 'desc',
  isRead,
  socialId,
  commentId,
}: FindNotificationsArgs) => {
  if (!recipientId && !actorId) {
    throw new ForbiddenException('Either recipientId or actorId must be provided');
  }
  const notifications = await prisma.notification.findMany({
    where: {
      ...(recipientId && { recipientId }),
      ...(actorId && { actorId }),
      ...(type && { type }),
      ...(isRead !== undefined && { isRead }),
      ...(socialId && { socialId }),
      ...(commentId && { commentId }),
    },
    orderBy: {
      createdAt: orderBy,
    },
    skip: offset,
    take: limit + 1,
  });
  const hasMore = notifications.length > limit;
  if (hasMore) {
    notifications.pop();
  }
  return { items: notifications, offset: hasMore ? offset + limit : null };
};
