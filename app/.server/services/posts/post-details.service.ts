import { prisma } from '~/.server/db/prisma/prisma';

import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from './utils/build-code-htmls';
import {
  buildLockedPaywallsByKey,
  buildPaywallsByKey,
  collectDisplayFileIdsFromPost,
  filterAccessiblePaywallsForPost,
} from './utils/build-post-paywall-bundle';

interface FindPostDetailsArgs {
  postId: string;
  userId?: string;
  theme?: 'light' | 'dark';
}

export const findPostDetails = async ({
  postId,
  userId,
  theme = 'dark',
}: FindPostDetailsArgs) => {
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
                  isActive: true,
                  expiresAt: true,
                  revokedAt: true,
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

  const fileIds = collectDisplayFileIdsFromPost({
    originalPost: post as any,
    accessiblePost: filteredPost as any,
  });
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
  const codeHtmlsById = await buildMergedCodeHtmlsByDocuments(
    [
      parsePostDocumentStructure(filteredPost?.document?.structure),
      ...(filteredPost?.paywalls ?? []).map((paywall) =>
        parsePostDocumentStructure(paywall.structure),
      ),
    ],
    theme,
  );
  const paywallsByKey = filteredPost ? buildPaywallsByKey(filteredPost as any) : {};
  const lockedPaywallsByKey = filteredPost
    ? buildLockedPaywallsByKey({
        originalPost: post as any,
        accessiblePost: filteredPost as any,
      })
    : {};

  return {
    post,
    filesById,
    codeHtmlsById,
    paywallsByKey,
    lockedPaywallsByKey,
  };
};
