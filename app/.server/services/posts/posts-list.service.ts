import { ChannelStatus, ChannelVisibility, PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';

import { channelPreviewSelect } from '../channels/channels.service';
import { userPreviewSelect } from '../users/user.service';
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

export const postPreviewSelect = {
  id: true,
  author: {
    select: userPreviewSelect,
  },
  channel: {
    select: channelPreviewSelect,
  },
  title: true,
  previewText: true,
  thumbnailFile: {
    select: {
      renderCache: true,
    },
  },
  categories: true,
  tags: true,
  relatedAssets: true,
  commentCount: true,
  reactionCount: true,
  publishedAt: true,
} as const;

interface SearchPostsListArgs {
  userId?: string;
  channelId?: string;
  channelSlug?: string;
  authorId?: string;
  theme?: 'light' | 'dark';
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export const searchPostsList = async ({
  userId,
  channelId,
  channelSlug,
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

  // 채널 검증
  let resolvedChannelId: string | undefined = channelId;
  if (channelId || channelSlug) {
    const channel = await prisma.channel.findUnique({
      where: channelId ? { id: channelId } : { slug: channelSlug! },
      select: { id: true, status: true, visibility: true },
    });
    if (!channel) {
      throw new NotFoundException('Channel not found');
    }
    if (channel.status !== ChannelStatus.ACTIVE) {
      throw new ForbiddenException('Inactive channel cannot be used');
    }
    if (channel.visibility === ChannelVisibility.PRIVATE) {
      throw new ForbiddenException('Private channel posts are not accessible');
    }
    resolvedChannelId = channel.id;
  }

  const result = await searchPrisma(prisma.post, {
    where: {
      status: PostStatus.PUBLISHED,
      publishedAt: { not: null },
      ...(authorId && { authorId }),
      ...(resolvedChannelId && { channelId: resolvedChannelId }),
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
      channel: {
        select: {
          id: true,
          slug: true,
          name: true,
          lang: true,
          i18n: true,
          status: true,
          visibility: true,
          currentAvatar: {
            select: {
              renderCache: true,
            },
          },
        },
      },
      thumbnailFile: {
        select: {
          renderCache: true,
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
