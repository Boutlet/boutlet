import { PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import { collectFileIdsFromStructure } from './utils/collect-file-ids';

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

  const fileIds = [
    ...new Set(
      result.items.flatMap((post) =>
        collectFileIdsFromStructure(
          (post as any).document?.structure as PostDocumentV1 | null,
        ),
      ),
    ),
  ];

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

  return {
    ...result,
    filesById,
  };
};
