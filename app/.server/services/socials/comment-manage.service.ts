// import { CommentStatus, NotificationType } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { NotFoundException } from '~/.server/lib/exceptions';
// import { normalizeComment } from '~/.server/lib/normalize-text';
// import { addQueue } from '~/.server/lib/stream/queue';
// import { StreamTopic } from '~/common/stream-topics';
// import { extractMentionIds } from '~/lib/utils';

// interface AddCommentArgs {
//   userId: string;
//   socialId: string;
//   content: string;
// }

// export const addComment = async ({ userId, socialId, content }: AddCommentArgs) => {
//   const [user, social] = await Promise.all([
//     prisma.user.findUnique({
//       where: { id: userId },
//       select: { id: true },
//     }),
//     prisma.social.findUnique({
//       where: { id: socialId },
//       select: { id: true, docId: true },
//     }),
//   ]);
//   if (!user) {
//     throw new NotFoundException('User not found');
//   }
//   if (!social) {
//     throw new NotFoundException('Social post not found');
//   }

//   const normalizedContent = normalizeComment(content);
//   const mentionIds = extractMentionIds(normalizedContent);
//   const mentionHandles = mentionIds.map((id) => id.toLowerCase());

//   const comment = await prisma.$transaction(async (tx) => {
//     const created = await tx.comment.create({
//       data: {
//         socialId,
//         content: normalizedContent,
//         authorId: userId,
//       },
//       include: {
//         author: {
//           include: {
//             currentAvatar: true,
//           },
//         },
//         reactions: true,
//       },
//     });
//     await tx.social.update({
//       where: { id: socialId },
//       data: { commentCount: { increment: 1 } },
//     });

//     if (mentionHandles.length > 0) {
//       const mentionedUsers = (
//         await tx.user.findMany({
//           where: {
//             handle: { in: mentionHandles },
//           },
//           select: { id: true },
//         })
//       ).filter(({ id }) => id !== userId); // 자기 자신 멘션 제외
//       if (mentionedUsers.length > 0) {
//         // 멘션 생성
//         const mentions = await Promise.all(
//           mentionedUsers.map(({ id }) =>
//             tx.commentMention.create({
//               data: {
//                 commentId: created.id,
//                 mentionedUserId: id,
//               },
//             }),
//           ),
//         );
//         // 알림 생성
//         const notifications = await Promise.all(
//           mentions.map((mention) =>
//             tx.notification.create({
//               data: {
//                 recipientId: mention.mentionedUserId,
//                 actorId: userId,
//                 type: NotificationType.commentMention,
//                 commentId: created.id,
//                 socialId: social.id,
//                 commentMentionId: mention.id,
//               },
//             }),
//           ),
//         );
//         await addQueue({
//           topic: StreamTopic.NOTIFICATION_NEW_MENTION_IN_COMMENT,
//           data: {
//             notificationIds: notifications.map(({ id }) => id),
//           },
//         });
//       }
//     }
//     return created;
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_COMMENT_ADDED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       commentId: comment.id,
//       userId: user.id,
//     },
//   });

//   return { items: [comment] };
// };

// interface RemoveCommentArgs {
//   userId: string;
//   socialId: string;
//   commentId: string;
// }

// export const removeComment = async ({
//   userId,
//   socialId,
//   commentId,
// }: RemoveCommentArgs) => {
//   const [user, social, comment] = await Promise.all([
//     prisma.user.findUnique({
//       where: { id: userId },
//       select: { id: true },
//     }),
//     prisma.social.findUnique({
//       where: { id: socialId },
//       select: { id: true, docId: true },
//     }),
//     prisma.comment.findUnique({
//       where: { id: commentId, socialId, authorId: userId, status: CommentStatus.active },
//       select: { id: true },
//     }),
//   ]);
//   if (!user) {
//     throw new NotFoundException('User not found');
//   }
//   if (!social) {
//     throw new NotFoundException('Social post not found');
//   }
//   if (!comment) {
//     throw new NotFoundException('Comment not found');
//   }

//   await prisma.$transaction(async (tx) => {
//     await tx.comment.update({
//       where: { id: commentId },
//       data: { status: CommentStatus.deleted, deletedAt: new Date() },
//     });
//     await tx.social.update({
//       where: { id: socialId },
//       data: { commentCount: { decrement: 1 } },
//     });
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_COMMENT_REMOVED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       commentId: comment.id,
//       userId: user.id,
//     },
//   });

//   return { items: [] } as unknown as ReturnType<typeof addComment>;
// };
