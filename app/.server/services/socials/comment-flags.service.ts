// import { CommentStatus } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { NotFoundException } from '~/.server/lib/exceptions';

// interface CreateCommentFlagArgs {
//   userId: string;
//   socialId: string;
//   commentId: string;
//   reason?: string;
// }

// export const createCommentFlag = async ({
//   userId,
//   socialId,
//   commentId,
//   reason,
// }: CreateCommentFlagArgs) => {
//   const [user, social, comment] = await Promise.all([
//     prisma.user.findUnique({
//       where: { id: userId },
//       select: { id: true },
//     }),
//     prisma.social.findUnique({
//       where: { id: socialId },
//       select: { id: true },
//     }),
//     prisma.comment.findUnique({
//       where: { id: commentId, socialId, status: CommentStatus.active },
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

//   const flag = await prisma.commentFlag.create({
//     data: {
//       commentId,
//       reporterId: userId,
//       reason,
//     },
//   });

//   return { items: [flag] };
// };
