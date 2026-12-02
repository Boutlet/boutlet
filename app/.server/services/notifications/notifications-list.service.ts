import { NotificationStatus, type Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { parseCursor, toCursor } from '~/.server/db/prisma/search/cursor';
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
    select: { ...postPreviewSelect, accessMode: true },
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
  lastActivityAt: true,
  bundleWindowEndsAt: true,
  bundleVersion: true,
  readVersion: true,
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
  const orderByValue = [{ lastActivityAt: orderBy }, { id: 'asc' }] as const;

  const snapshot = await prisma.$transaction(async (tx) => {
    const key = `notification-recipient:${recipientId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    const [clock] = await tx.$queryRaw<
      Array<{ now: Date }>
    >`SELECT clock_timestamp() AS now`;
    let normalizedCursor = cursor;
    if (cursor) {
      const fields = parseCursor<Record<string, unknown>>(cursor);
      if (fields.lastActivityAt === undefined && fields.createdAt !== undefined)
        normalizedCursor = toCursor({ lastActivityAt: fields.createdAt, id: fields.id });
    }
    const notificationRows = {
      findMany: (
        args: Pick<Prisma.NotificationFindManyArgs, 'where' | 'orderBy' | 'take'>,
      ) => tx.notification.findMany({ ...args, select: notificationDataSelect }),
    };
    const result = await searchPrisma(notificationRows, {
      where: {
        recipientId,
        inAppVisible: true,
        ...(actorUserId && { actorUserId }),
        status: {
          not: NotificationStatus.ARCHIVED,
        },
      },
      orderBy: [...orderByValue],
      limit,
      cursor: normalizedCursor,
    });
    const unreadCount = await tx.notification.count({
      where: { recipientId, inAppVisible: true, status: NotificationStatus.UNREAD },
    });
    return { ...result, unreadCount, snapshotAsOf: clock.now.toISOString() };
  });

  const publicResult = {
    ...snapshot,
    items: snapshot.items.map((notification) => {
      const templateData = sanitizeNotificationTemplateData(notification.templateData);
      const post = notification.post;
      if (post?.accessMode !== 'PREMIUM') return { ...notification, templateData };

      // Notification recipients do not inherit access to the referenced post.
      // Old template snapshots can also contain the body excerpt and its cover.
      return {
        ...notification,
        post: { ...post, previewText: null, thumbnailFile: null },
        preview: null,
        content: null,
        structure: null,
        i18n: null,
        imageUrl: null,
        templateData:
          templateData && typeof templateData === 'object' && !Array.isArray(templateData)
            ? { ...templateData, post: null }
            : null,
      };
    }),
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
