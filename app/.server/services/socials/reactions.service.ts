// import type { ReactionKind as PrismaReactionKind } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { AlreadyExistsException, NotFoundException } from '~/.server/lib/exceptions';
// import { addQueue } from '~/.server/lib/stream/queue';
// import { StreamTopic } from '~/common/stream-topics';

// interface AddReactionArgs {
//   userId: string;
//   socialId: string;
//   reactionKind: string;
// }

// export const addReaction = async ({
//   userId,
//   socialId,
//   reactionKind,
// }: AddReactionArgs) => {
//   const kind = reactionKind as PrismaReactionKind;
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

//   const existingReaction = await prisma.socialReaction.findUnique({
//     where: {
//       uniq_social_reaction_per_kind: {
//         socialId,
//         userId,
//         kind,
//       },
//     },
//     select: { id: true },
//   });
//   if (existingReaction) {
//     throw new AlreadyExistsException('Reaction already exists');
//   }

//   const reaction = await prisma.$transaction(async (tx) => {
//     const created = await tx.socialReaction.create({
//       data: {
//         socialId,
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
//     await tx.social.update({
//       where: { id: socialId },
//       data: {
//         reactionCount: { increment: 1 },
//         ...(shouldIncrementLikeCount && { likeCount: { increment: 1 } }),
//       },
//     });
//     return created;
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_REACTION_ADDED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       reactionId: reaction.id,
//       reactionKind: reaction.kind,
//       userId: user.id,
//     },
//   });

//   return { items: [reaction] };
// };

// interface RemoveReactionArgs {
//   userId: string;
//   socialId: string;
//   reactionKind: string;
// }

// export const removeReaction = async ({
//   userId,
//   socialId,
//   reactionKind,
// }: RemoveReactionArgs) => {
//   const kind = reactionKind as PrismaReactionKind;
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

//   const existingReaction = await prisma.socialReaction.findUnique({
//     where: {
//       uniq_social_reaction_per_kind: {
//         socialId,
//         userId,
//         kind,
//       },
//     },
//     select: { id: true },
//   });
//   if (!existingReaction) {
//     throw new NotFoundException('Reaction not found');
//   }

//   await prisma.$transaction(async (tx) => {
//     await tx.socialReaction.delete({
//       where: { id: existingReaction.id },
//     });
//     const shouldDecrementLikeCount = kind === 'like' || kind === 'love';
//     await tx.social.update({
//       where: { id: socialId },
//       data: {
//         reactionCount: { decrement: 1 },
//         ...(shouldDecrementLikeCount && { likeCount: { decrement: 1 } }),
//       },
//     });
//   });

//   // 스트림 큐 추가
//   await addQueue({
//     topic: StreamTopic.SOCIAL_REACTION_REMOVED,
//     data: {
//       socialId: social.id,
//       socialDocId: social.docId,
//       reactionId: existingReaction.id,
//       reactionKind: kind,
//       userId: user.id,
//     },
//   });

//   return {
//     items: [],
//   } as unknown as ReturnType<typeof addReaction>;
// };
