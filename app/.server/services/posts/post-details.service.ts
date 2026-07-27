import { ChannelStatus, PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';

import {
  buildAccessiblePostPaywallWhereInput,
  buildLockedPostPaywallWhereInput,
} from './utils/build-accessible-post-paywall-filter';
import {
  canAccessRestrictedChannelPost,
  isPubliclyAccessibleChannelPost,
} from './utils/build-channel-post-access-filter';
import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from './utils/build-code-htmls';
import { fetchLinkPreviewsByIds } from './utils/build-link-previews-by-id';
import {
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByKey,
  collectAllAccessibleFileIdsFromPost,
  collectLockedThumbnailFileIdsFromPaywalls,
  filterAccessiblePaywallsForPost,
} from './utils/build-post-paywall-bundle';
import { buildSignedFilesById } from './utils/build-signed-files-by-id';
import { collectDisplayLinkPreviewIdsFromPost } from './utils/collect-link-preview-ids';
import { maskPremiumPostDocumentIfLocked } from './utils/paywall-free-unlock';
import {
  lockedPostPaywallSelect,
  postPaywallOptionSelect,
} from './utils/post-paywall-select';
import {
  postCurationPoolSummarySelect,
  publicPostScalarSelect,
} from './utils/post-response-select';

interface FindPostDetailsArgs {
  postId: string;
  userId?: string;
  authorSlug?: string;
  theme?: 'light' | 'dark';
}

export const findPostDetails = async ({
  postId,
  userId,
  authorSlug,
  theme = 'dark',
}: FindPostDetailsArgs) => {
  const post = await prisma.post.findUnique({
    where: { id: postId, status: { not: PostStatus.DELETED } },
    select: {
      ...publicPostScalarSelect,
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
      curationPool: {
        select: postCurationPoolSummarySelect,
      },
      document: true,
      paywalls: {
        where: buildAccessiblePostPaywallWhereInput({ userId }),
        orderBy: [{ createdAt: 'asc' }],
        select: {
          id: true,
          postId: true,
          key: true,
          scope: true,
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
          freeUnlockEnabled: true,
          freeUnlockDelaySec: true,
          freeUnlockAt: true,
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
            select: postPaywallOptionSelect,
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
  });

  if (!post) {
    return {
      post: null,
      filesById: {},
      linkPreviewsById: {},
      paywallsByKey: {},
    };
  }

  // 채널 검증
  if (
    post?.channel &&
    post.channel.status !== ChannelStatus.ACTIVE &&
    post.channel.status !== ChannelStatus.DELETED
  ) {
    throw new ForbiddenException('Inactive channel cannot be used');
  }
  if (!isPubliclyAccessibleChannelPost(post)) {
    const hasAccess = await canAccessRestrictedChannelPost({ post, userId });
    if (!hasAccess) {
      return {
        post: null,
        filesById: {},
        linkPreviewsById: {},
        paywallsByKey: {},
      };
    }
  }

  const filteredPost = maskPremiumPostDocumentIfLocked(
    filterAccessiblePaywallsForPost(post as any, userId) as any,
  );
  const lockedPaywalls = await prisma.postPaywall.findMany({
    where: buildLockedPostPaywallWhereInput({ userId, postIds: [postId] }),
    orderBy: [{ createdAt: 'asc' }],
    select: lockedPostPaywallSelect,
  });

  const accessibleFileIds = collectAllAccessibleFileIdsFromPost(filteredPost as any);
  const lockedThumbnailIds = collectLockedThumbnailFileIdsFromPaywalls(lockedPaywalls);
  const fileIds = [...new Set([...accessibleFileIds, ...lockedThumbnailIds])];
  const filesById = await buildSignedFilesById(fileIds, 120);
  const linkPreviewIds = collectDisplayLinkPreviewIdsFromPost({
    accessiblePost: filteredPost as any,
  });
  const linkPreviewsById = await fetchLinkPreviewsByIds(prisma, linkPreviewIds);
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
  const lockedPaywallsByKey =
    buildLockedPaywallsByPostIdFromPaywalls(lockedPaywalls as any)[postId] ?? {};

  if (authorSlug && post?.author?.handle !== authorSlug) {
    throw new NotFoundException('Post not found');
  }

  return {
    post: filteredPost,
    filesById,
    linkPreviewsById,
    codeHtmlsById,
    paywallsByKey,
    lockedPaywallsByKey,
  };
};
