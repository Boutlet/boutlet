import { PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';

import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from './utils/build-code-htmls';
import {
  buildLockedPaywallsByPostId,
  buildPaywallsByPostId,
  collectAllFileIdsFromPosts,
  filterAccessiblePaywallsForPosts,
} from './utils/build-post-paywall-bundle';

interface SearchPostsListArgs {
  userId?: string;
  authorId?: string;
  theme?: 'light' | 'dark';
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export const searchPostsList = async ({
  userId,
  authorId,
  theme = 'dark',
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

  const filteredItems = filterAccessiblePaywallsForPosts(result.items as any, userId);
  const fileIds = collectAllFileIdsFromPosts(filteredItems as any);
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

  const codeHtmlEntries = await Promise.all(
    filteredItems.map(async (filteredPost) => {
      const codeHtmlsById = await buildMergedCodeHtmlsByDocuments(
        [
          parsePostDocumentStructure(filteredPost?.document?.structure),
          ...(filteredPost?.paywalls ?? []).map((paywall) =>
            parsePostDocumentStructure(paywall.structure),
          ),
        ],
        theme,
      );
      return [filteredPost.id, codeHtmlsById] as const;
    }),
  );
  const codeHtmlsByPostId = Object.fromEntries(codeHtmlEntries);

  const paywallsByPostId = buildPaywallsByPostId(filteredItems as any);
  const lockedPaywallsByPostId = buildLockedPaywallsByPostId({
    originalPosts: result.items as any,
    accessiblePosts: filteredItems as any,
  });

  return {
    ...result,
    filesById,
    codeHtmlsByPostId,
    paywallsByPostId,
    lockedPaywallsByPostId,
  };
};
