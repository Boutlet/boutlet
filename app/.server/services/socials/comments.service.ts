// import { CommentStatus } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// // import { COMMENTS_PAGE_SIZE } from '~/common/config';

// interface FindCommentListArgs {
//   socialId?: string;
//   ids?: string[];
//   orderBy?: 'asc' | 'desc';
//   offset?: number;
//   limit?: number;
//   status?: CommentStatus;
// }

// export const findCommentList = async ({
//   socialId,
//   ids,
//   orderBy = 'asc',
//   offset = 0,
//   limit = COMMENTS_PAGE_SIZE,
//   status = CommentStatus.active,
// }: FindCommentListArgs) => {
//   const comments = await prisma.comment.findMany({
//     where: {
//       ...(socialId && { socialId }),
//       ...(ids && { id: { in: ids } }),
//       status,
//     },
//     include: {
//       author: {
//         include: {
//           currentAvatar: true,
//         },
//       },
//       reactions: true,
//     },
//     orderBy: {
//       createdAt: orderBy,
//     },
//     skip: offset,
//     take: limit + 1,
//   });
//   const hasMore = comments.length > limit;
//   if (hasMore) {
//     comments.pop();
//   }
//   return { items: comments, offset: hasMore ? offset + limit : null };
// };
