// import { CommentStatus, type ReactionKind as PrismaReactionKind } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { AlreadyExistsException, NotFoundException } from '~/.server/lib/exceptions';
// import { addQueue } from '~/.server/lib/stream/queue';
// import { StreamTopic } from '~/common/stream-topics';

// interface AddCommentReactionArgs {
//   userId: string;
//   socialId: string;
//   commentId: string;
//   reactionKind: string;
// }

// export const addCommentReaction = async ({
//   userId,
//   socialId,
//   commentId,
//   reactionKind,
// }: AddCommentReactionArgs) => {
//   const kind = reactionKind as PrismaReactionKind;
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
//       where: { id: commentId, status: CommentStatus.active },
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

//   const existingCommentReaction = await prisma.commentReaction.findUnique({
//     where: {
//       uniq_reaction_per_kind: {
//         commentId,
//         userId,
//         kind,
//       },
//     },
//     select: { id: true },
//   });
//   if (existingCommentReaction) {
//     throw new AlreadyExistsException('Reaction already exists');
//   }

//   const commentReaction = await prisma.$transaction(async (tx) => {
//     const created = await tx.commentReaction.create({
//       data: {
//         commentId,
//         userId,
//         kind,
//       },
//       include: {
//         user: {
//           include: {
//             currentAvatar: true,
//           },
//         },
//       },
//     });
//     const shouldIncrementLikeCount = kind === 'like' || kind === 'love';
//     if (shouldIncrementLikeCount) {
//       await tx.comment.update({
//         where: { id: commentId },
//         data: {
//           likeCount: { increment: 1 },
//         },
//       });
//     }
//     return created;
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_COMMENT_REACTION_ADDED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       commentId: comment.id,
//       commentReactionId: commentReaction.id,
//       commentReactionKind: commentReaction.kind,
//       userId: user.id,
//     },
//   });

//   return { items: [commentReaction] };
// };

// interface RemoveCommentReactionArgs {
//   userId: string;
//   socialId: string;
//   commentId: string;
//   reactionKind: string;
// }

// export const removeCommentReaction = async ({
//   userId,
//   socialId,
//   commentId,
//   reactionKind,
// }: RemoveCommentReactionArgs) => {
//   const kind = reactionKind as PrismaReactionKind;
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
//       where: { id: commentId, status: CommentStatus.active },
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

//   const existingCommentReaction = await prisma.commentReaction.findUnique({
//     where: {
//       uniq_reaction_per_kind: {
//         commentId,
//         userId,
//         kind,
//       },
//     },
//     select: { id: true },
//   });
//   if (!existingCommentReaction) {
//     throw new NotFoundException('Reaction not found');
//   }

//   await prisma.$transaction(async (tx) => {
//     await tx.commentReaction.delete({
//       where: { id: existingCommentReaction.id },
//     });
//     const shouldDecrementLikeCount = kind === 'like' || kind === 'love';
//     if (shouldDecrementLikeCount) {
//       await tx.comment.update({
//         where: { id: commentId },
//         data: {
//           likeCount: { decrement: 1 },
//         },
//       });
//     }
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_COMMENT_REACTION_REMOVED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       commentId: comment.id,
//       commentReactionId: existingCommentReaction.id,
//       commentReactionKind: kind,
//       userId: user.id,
//     },
//   });

//   return {
//     items: [],
//   } as unknown as ReturnType<typeof addCommentReaction>;
// };
