import { PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';

import {
  buildPaywallsByPostId,
  collectAllFileIdsFromPosts,
} from './utils/build-post-paywall-bundle';

interface SearchPostsListArgs {
  authorId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export const searchPostsList = async ({
  authorId,
  orderBy = 'desc',
  limit,
  cursor,
}: SearchPostsListArgs) => {
  let orderByValue: any;
  switch (orderBy) {
    default:
      orderByValue = [
        { publishedAt: orderBy as 'asc' | 'desc' },
        { createdAt: 'asc' },
        { id: 'asc' },
      ];
  }

  const result = await searchPrisma(prisma.post, {
    where: {
      status: PostStatus.PUBLISHED,
      publishedAt: { not: null },
      ...(authorId && { authorId }),
    },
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
    orderBy: orderByValue as any,
    limit,
    cursor,
  });

  const fileIds = collectAllFileIdsFromPosts(result.items as any);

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
  const paywallsByPostId = buildPaywallsByPostId(result.items as any);

  return {
    ...result,
    filesById,
    paywallsByPostId,
  };
};
