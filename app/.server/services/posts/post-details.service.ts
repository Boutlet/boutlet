import { ChannelStatus, PostStatus } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { ForbiddenException } from '~/.server/lib/exceptions';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import { isPublicIndexablePost } from '~/common/utils/post-indexability';

import { readPostCurationSummaries } from '../curation/curation-summary.service';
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
import { buildAccessibleConnectedPostWhere } from './utils/build-connected-post-where';
import { fetchLinkPreviewsByIds } from './utils/build-link-previews-by-id';
import { buildPostBoutContexts } from './utils/build-post-bout-context';
import {
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByKey,
  collectAllAccessibleFileIdsFromPost,
  collectLockedThumbnailFileIdsFromPaywalls,
  filterAccessiblePaywallsForPost,
} from './utils/build-post-paywall-bundle';
import { buildPostQuoteContexts } from './utils/build-post-quote-context';
import { buildQuotePostPolicy } from './utils/build-quote-post-policy';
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
import { readPostDetailRewardInfo } from './utils/read-post-detail-reward-info';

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
  const now = new Date();
  // Role visibility must be checked before selecting the body. Otherwise an
  // unpublished/redacted Bout or Mission loses its context and looks like an
  // ordinary authored Post to the renderer and SEO. Keep ordinary detail ACLs
  // unchanged: only the attached role and its actual parents are guarded here.
  const roleWhere = buildAccessibleConnectedPostWhere({
    ...buildQuotePostPolicy({ userId, now }),
    accessiblePostWhere: {},
  });
  const post = await prisma.post.findUnique({
    where: { ...roleWhere, id: postId, status: { not: PostStatus.DELETED } },
    select: {
      ...publicPostScalarSelect,
      author: {
        select: {
          id: true,
          isActive: true,
          deletedAt: true,
          kind: true,
          displayName: true,
          handle: true,
          currentAvatar: {
            select: { fileId: true, renderCache: true },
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
          linkOnly: true,
          deletedAt: true,
          currentAvatar: {
            select: {
              fileId: true,
              renderCache: true,
            },
          },
        },
      },
      thumbnailFile: {
        select: {
          id: true,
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
          extra: true,
          preview: true,
          thumbnailFileId: true,
          structure: true,
          i18nByBlockId: true,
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

  const publicIndexable = isPublicIndexablePost(post);
  const { isActive: _authorActive, deletedAt: _authorDeleted, ...author } = post.author;
  const channel = post.channel
    ? (({ linkOnly: _linkOnly, deletedAt: _channelDeleted, ...preview }) => preview)(
        post.channel,
      )
    : null;
  const responsePost = { ...post, author, channel, publicIndexable };

  const filteredPost = maskPremiumPostDocumentIfLocked(
    filterAccessiblePaywallsForPost(responsePost as any, userId) as any,
  );
  const lockedPaywalls = await prisma.postPaywall.findMany({
    where: buildLockedPostPaywallWhereInput({ userId, postIds: [postId] }),
    orderBy: [{ createdAt: 'asc' }],
    select: lockedPostPaywallSelect,
  });

  // Detail SSR uses the same public, viewer-aware relationships as the feed/API.
  const boutContexts =
    publicIndexable && new Date(post.publishedAt).getTime() <= now.getTime()
      ? await buildPostBoutContexts(prisma, [filteredPost as any], {
          userId,
          lockedPaywallPostIds: new Set(lockedPaywalls.map((paywall) => paywall.postId)),
          now,
        })
      : new Map();

  const quoteContexts =
    post.status === PostStatus.PUBLISHED &&
    post.publishedAt &&
    new Date(post.publishedAt).getTime() <= now.getTime()
      ? await buildPostQuoteContexts(prisma, [filteredPost as any], boutContexts, {
          userId,
          now,
          lockedPaywallPostIds: new Set(lockedPaywalls.map((paywall) => paywall.postId)),
        })
      : new Map();

  const boutContext = boutContexts.get(postId) ?? null;
  const detailBoutContext =
    boutContext?.role === 'BOUT' || boutContext?.role === 'MISSION'
      ? {
          ...boutContext,
          rewardInfo: await readPostDetailRewardInfo(prisma, boutContext, now),
        }
      : boutContext;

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
    (await buildLockedPaywallsByPostIdFromPaywalls(lockedPaywalls as any, prisma))[
      postId
    ] ?? {};

  const curationSummaries = await readPostCurationSummaries([postId]);
  return sanitizeNsfwPayload({
    post: {
      ...filteredPost,
      curationSummary: curationSummaries.get(postId) ?? null,
      boutContext: detailBoutContext,
      quote: quoteContexts.get(postId)?.quote ?? null,
      connectedPostCount: quoteContexts.get(postId)?.connectedPostCount ?? 0,
    },
    filesById,
    linkPreviewsById,
    codeHtmlsById,
    paywallsByKey,
    lockedPaywallsByKey,
  });
};
