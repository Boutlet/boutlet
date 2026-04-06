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
  collectDisplayFileIdsFromPosts,
  filterAccessiblePaywallsForPosts,
} from './utils/build-post-paywall-bundle';
import { buildSignedFilesById } from './utils/build-signed-files-by-id';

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
        select: {
          id: true,
          postId: true,
          key: true,
          title: true,
          description: true,
          preview: true,
          thumbnailFileId: true,
          structure: true,
          markdown: true,
          contentHash: true,
          limitedSaleEnabled: true,
          maxSupply: true,
          saleEndsAt: true,
          reserveSeconds: true,
          status: true,
          blockCount: true,
          purchaseCount: true,
          lastPurchasedAt: true,
          createdAt: true,
          updatedAt: true,
          accesses: userId
            ? {
                where: {
                  userId,
                },
                select: {
                  userId: true,
                  grantType: true,
                  isActive: true,
                  expiresAt: true,
                  revokedAt: true,
                  purchase: {
                    select: {
                      optionId: true,
                      network: true,
                      caip: true,
                      chainId: true,
                      tokenSymbol: true,
                      tokenAddress: true,
                      tokenDecimals: true,
                      priceDisplay: true,
                      priceAtomic: true,
                      payTo: true,
                      txHash: true,
                      createdAt: true,
                    },
                  },
                },
              }
            : false,
          options: {
            orderBy: [{ createdAt: 'asc' }],
            select: {
              id: true,
              paywallId: true,
              label: true,
              network: true,
              caip: true,
              chainId: true,
              tokenSymbol: true,
              tokenAddress: true,
              tokenDecimals: true,
              priceDisplay: true,
              priceAtomic: true,
              payTo: true,
              settlementMethod: true,
              isActive: true,
              isDefault: true,
            },
          },
        },
      },
      reactions: {
        select: {
          userId: true,
          kind: true,
        },
      },
      ...(userId && {
        bookmarks: {
          where: {
            userId,
          },
          select: {
            userId: true,
          },
        },
      }),
    },
    orderBy: orderByValue as any,
    limit,
    cursor,
  });

  const filteredItems = filterAccessiblePaywallsForPosts(result.items as any, userId);
  const fileIds = collectDisplayFileIdsFromPosts({
    originalPosts: result.items as any,
    accessiblePosts: filteredItems as any,
  });
  const filesById = await buildSignedFilesById(fileIds, 120);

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
