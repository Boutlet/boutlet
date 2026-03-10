// import type { NotificationType } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { ForbiddenException } from '~/.server/lib/exceptions';

// interface FindNotificationsArgs {
//   recipientId?: string;
//   actorId?: string;
//   type?: NotificationType;
//   types?: NotificationType[];
//   offset?: number;
//   limit?: number;
//   orderBy?: 'asc' | 'desc';
//   isRead?: boolean;
//   socialId?: string;
//   commentId?: string;
// }

// export const findNotifications = async ({
//   recipientId,
//   actorId,
//   type,
//   types,
//   offset = 0,
//   limit = 20,
//   orderBy = 'desc',
//   isRead,
//   socialId,
//   commentId,
// }: FindNotificationsArgs) => {
//   if (!recipientId && !actorId) {
//     throw new ForbiddenException('Either recipientId or actorId must be provided');
//   }
//   const notifications = await prisma.notification.findMany({
//     where: {
//       ...(recipientId && { recipientId }),
//       ...(actorId && { actorId }),
//       ...(type && { type }),
//       ...(types && { type: { in: types } }),
//       ...(isRead !== undefined
//         ? isRead
//           ? { readAt: { not: null } }
//           : { readAt: null }
//         : {}),
//       ...(socialId && { socialId }),
//       ...(commentId && { commentId }),
//     },
//     orderBy: {
//       createdAt: orderBy,
//     },
//     skip: offset,
//     take: limit + 1,
//     include: {
//       actor: {
//         include: {
//           currentAvatar: true,
//         },
//       },
//       social: true,
//       comment: true,
//     },
//   });
//   const hasMore = notifications.length > limit;
//   if (hasMore) {
//     notifications.pop();
//   }
//   return { items: notifications, offset: hasMore ? offset + limit : null };
// };

// export const countUnreadNotifications = async (recipientId: string) => {
//   return prisma.notification.count({
//     where: {
//       recipientId,
//       readAt: null,
//     },
//   });
// };
