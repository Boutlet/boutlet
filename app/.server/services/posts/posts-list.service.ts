import { PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';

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
      document: true,
    },
    orderBy: orderByValue as any,
    limit,
    cursor,
  });
  return result;
};
