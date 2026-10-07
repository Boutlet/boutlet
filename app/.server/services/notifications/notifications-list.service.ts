import { NotificationStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';

import { channelEventPreviewSelect } from '../channels/channel-events.service';
import { channelRequestPreviewSelect } from '../channels/channel-requests.service';
import { channelPreviewSelect } from '../channels/channels.service';
import { commentPreviewSelect } from '../comments/comments-list.service';
import { postPreviewSelect } from '../posts/posts-list.service';
import { userPreviewSelect } from '../users/user.service';
import { sanitizeNotificationTemplateData } from './notification-privacy';

export const notificationDataSelect = {
  id: true,
  recipient: {
    select: userPreviewSelect,
  },
  actorUser: {
    select: userPreviewSelect,
  },
  kind: true,
  status: true,
  title: true,
  preview: true,
  content: true,
  structure: true,
  templateKey: true,
  templateData: true,
  i18n: true,
  imageUrl: true,
  url: true,
  comment: {
    select: commentPreviewSelect,
  },
  post: {
    select: postPreviewSelect,
  },
  channelEvent: {
    select: channelEventPreviewSelect,
  },
  channel: {
    select: channelPreviewSelect,
  },
  channelRequest: {
    select: channelRequestPreviewSelect,
  },
  bundleKey: true,
  bundleCount: true,
  lastBundledAt: true,
  readAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface SearchNotificationsListArgs {
  recipientId: string;
  actorUserId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export const searchNotificationsList = async ({
  recipientId,
  actorUserId,
  orderBy = 'desc',
  limit = 40,
  cursor,
}: SearchNotificationsListArgs) => {
  if (!recipientId) throw new Error('Notification recipient is required');
  let orderByValue: any;
  switch (orderBy) {
    default:
      orderByValue = [{ createdAt: orderBy as 'asc' | 'desc' }, { id: 'asc' }];
  }

  const result = await searchPrisma(prisma.notification, {
    where: {
      recipientId,
      inAppVisible: true,
      ...(actorUserId && { actorUserId }),
      status: {
        not: NotificationStatus.ARCHIVED,
      },
    },
    select: notificationDataSelect,
    orderBy: orderByValue as any,
    limit,
    cursor,
  });

  const publicResult = {
    ...result,
    items: result.items.map((notification) => ({
      ...notification,
      templateData: sanitizeNotificationTemplateData(notification.templateData),
    })),
  };

  return sanitizeNsfwPayload(publicResult);
};

export const countUnreadNotifications = async (recipientId: string) => {
  if (!recipientId) throw new Error('Notification recipient is required');
  const result = await prisma.notification.count({
    where: {
      recipientId,
      inAppVisible: true,
      status: NotificationStatus.UNREAD,
    },
  });
  return result;
};
