import { prisma } from '~/.server/db/prisma/prisma';

import {
  buildPaywallsByKey,
  collectAllFileIdsFromPost,
  filterAccessiblePaywallsForPost,
} from './utils/build-post-paywall-bundle';

export const findPostDetails = async (postId: string, userId?: string) => {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      author: {
        select: {
          id: true,
          kind: true,
          email: true,
          displayName: true,
          handle: true,
          currentAvatar: {
            select: { renderCache: true },
          },
        },
      },
      document: true,
      paywalls: {
        where: {
          status: {
            not: 'DELETED',
          },
        },
        orderBy: [{ createdAt: 'asc' }],
        include: {
          options: {
            orderBy: [{ createdAt: 'asc' }],
          },
        },
      },
      reactions: {
        select: {
          userId: true,
          kind: true,
        },
      },
    },
  });

  if (!post) {
    return {
      post: null,
      filesById: {},
      paywallsByKey: {},
    };
  }

  const filteredPost = filterAccessiblePaywallsForPost(post as any, userId);

  const fileIds = filteredPost ? collectAllFileIdsFromPost(filteredPost as any) : [];
  const files =
    fileIds.length > 0
      ? await prisma.userFile.findMany({
          where: {
            id: { in: fileIds },
            deletedAt: null,
          },
          select: {
            id: true,
            mimeType: true,
            publicUrl: true,
            renderCache: true,
          },
        })
      : [];

  const filesById = Object.fromEntries(files.map((file) => [file.id, file]));
  const paywallsByKey = filteredPost ? buildPaywallsByKey(filteredPost as any) : {};

  return {
    post,
    filesById,
    paywallsByKey,
  };
};
