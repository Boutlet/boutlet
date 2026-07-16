import {
  ChannelMemberStatus,
  ChannelStatus,
  ChannelVisibility,
  PostStatus,
  PostType,
} from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import {
  ForbiddenException,
  InvalidException,
  NotFoundException,
} from '~/.server/lib/exceptions';
import { DAY, OrderBy } from '~/common/constants';

import { channelPreviewSelect } from '../channels/channels.service';
import { userPreviewSelect } from '../users/user.service';
import {
  buildAccessiblePostPaywallWhereInput,
  buildLockedPostPaywallWhereInput,
} from './utils/build-accessible-post-paywall-filter';
import { buildChannelPostAccessFilter } from './utils/build-channel-post-access-filter';
import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from './utils/build-code-htmls';
import { fetchLinkPreviewsByIds } from './utils/build-link-previews-by-id';
import {
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByPostId,
  collectAllAccessibleFileIdsFromPosts,
  collectLockedThumbnailFileIdsFromPaywalls,
  filterAccessiblePaywallsForPosts,
} from './utils/build-post-paywall-bundle';
import { buildSignedFilesById } from './utils/build-signed-files-by-id';
import { collectDisplayLinkPreviewIdsFromPosts } from './utils/collect-link-preview-ids';
import {
  lockedPostPaywallSelect,
  postPaywallOptionSelect,
} from './utils/post-paywall-select';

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
  userId?: string; // 조회하는 유저의 ID
  channelId?: string;
  channelSlug?: string;
  bannedChannelSlugs?: string[];
  onlyArticleChannelSlugs?: string[];
  authorId?: string;
  relatedAssets?: string[];
  onlyBookmarked?: boolean;
  onlyPinned?: boolean;
  pinScope?: 'user' | 'channel';
  keyword?: string;
  theme?: 'light' | 'dark';
  orderBy?: 'desc' | 'asc' | 'latest-bookmark' | 'reaction-comment-desc';
  recentDays?: number;
  limit?: number;
  cursor?: string | null;
}

export const searchPostsList = async ({
  userId,
  channelId,
  channelSlug,
  bannedChannelSlugs,
  onlyArticleChannelSlugs,
  authorId,
  relatedAssets,
  onlyBookmarked,
  onlyPinned,
  pinScope = 'user',
  keyword,
  theme = 'dark',
  orderBy = 'desc',
  recentDays,
  limit,
  cursor,
}: SearchPostsListArgs) => {
  let orderByValue: any;
  switch (orderBy) {
    case OrderBy.LATEST_BOOKMARK:
      orderByValue = [{ createdAt: 'desc' }, { id: 'asc' }];
      break;
    case 'reaction-comment-desc':
      orderByValue = [
        { reactionCount: 'desc' },
        { commentCount: 'desc' },
        { publishedAt: 'desc' },
        { id: 'asc' },
      ];
      break;
    default:
      orderByValue = [
        { publishedAt: orderBy as 'asc' | 'desc' },
        { createdAt: 'asc' },
        { id: 'asc' },
      ];
  }

  const keywordTrimmed = keyword?.trim();

  if (onlyBookmarked && !userId) {
    throw new InvalidException('userId is required when onlyBookmarked is true');
  }
  if (orderBy === OrderBy.LATEST_BOOKMARK && !onlyBookmarked) {
    throw new InvalidException(
      'latest-bookmark orderBy is only allowed when onlyBookmarked is true',
    );
  }
  if (onlyPinned && pinScope === 'user' && !authorId) {
    throw new InvalidException(
      'userId is required when onlyPinned is true with user scope',
    );
  }
  if (recentDays !== undefined && (!Number.isInteger(recentDays) || recentDays <= 0)) {
    throw new InvalidException('recentDays must be a positive integer');
  }

  // 채널 검증
  let resolvedChannelId: string | undefined = channelId;
  let resolvedChannelSlug: string | undefined = channelSlug;
  if (channelId || channelSlug) {
    const channel = await prisma.channel.findUnique({
      where: channelId ? { id: channelId } : { slug: channelSlug! },
      select: { id: true, status: true, visibility: true, slug: true },
    });
    if (!channel) {
      throw new NotFoundException('Channel not found');
    }
    if (
      channel.status !== ChannelStatus.ACTIVE &&
      channel.status !== ChannelStatus.DELETED
    ) {
      throw new ForbiddenException('Inactive channel cannot be used');
    }
    if (channel.visibility === ChannelVisibility.PRIVATE) {
      if (!userId) {
        return {
          items: [],
          cursor: 'NOT_ACCESSIBLE',
        };
      }
      const membership = await prisma.channelMember.findUnique({
        where: {
          channelId_userId: {
            channelId: channel.id,
            userId,
          },
        },
        select: { status: true },
      });
      if (!membership || membership.status !== ChannelMemberStatus.ACTIVE) {
        throw new ForbiddenException('Private channel posts are not accessible');
      }
    }
    resolvedChannelId = channel.id;
    resolvedChannelSlug = channel.slug;
  }

  if (onlyPinned && pinScope === 'channel' && !resolvedChannelId) {
    throw new InvalidException(
      'channelId or channelSlug is required when onlyPinned is true with channel scope',
    );
  }

  const accessibleChannelIds = userId
    ? (
        await prisma.channelMember.findMany({
          where: { userId, status: ChannelMemberStatus.ACTIVE },
          select: { channelId: true },
        })
      ).map((membership) => membership.channelId)
    : undefined;

  const publishedAtSince = recentDays
    ? new Date(Date.now() - recentDays * DAY)
    : undefined;

  const postWhere = {
    type: { not: PostType.PORTFOLIO },
    status: PostStatus.PUBLISHED,
    publishedAt: publishedAtSince
      ? {
          not: null,
          gte: publishedAtSince,
        }
      : { not: null },
    AND: [
      buildChannelPostAccessFilter({ userId, accessibleChannelIds }),
      ...(bannedChannelSlugs?.length
        ? [
            {
              OR: [
                { channelId: null },
                { channel: { slug: { notIn: bannedChannelSlugs } } },
              ],
            },
          ]
        : []),
      ...(onlyArticleChannelSlugs?.length
        ? resolvedChannelId
          ? resolvedChannelSlug && onlyArticleChannelSlugs.includes(resolvedChannelSlug)
            ? [{ type: PostType.ARTICLE }]
            : []
          : [
              {
                OR: [
                  { channelId: null },
                  { channel: { slug: { notIn: onlyArticleChannelSlugs } } },
                  {
                    AND: [
                      { channel: { slug: { in: onlyArticleChannelSlugs } } },
                      { type: PostType.ARTICLE },
                    ],
                  },
                ],
              },
            ]
        : []),
    ],
    ...(authorId && { authorId }),
    ...(resolvedChannelId && { channelId: resolvedChannelId }),
    ...(relatedAssets && { relatedAssets: { hasSome: relatedAssets } }),
    ...(keywordTrimmed && {
      OR: [
        { title: { contains: keywordTrimmed, mode: 'insensitive' } },
        { contentText: { contains: keywordTrimmed, mode: 'insensitive' } },
      ],
    }),
    ...(onlyBookmarked && {
      bookmarks: {
        some: {
          userId,
        },
      },
    }),
    ...(onlyPinned &&
      pinScope === 'user' && {
        userPins: {
          some: {
            userId: authorId,
          },
        },
      }),
    ...(onlyPinned &&
      pinScope === 'channel' &&
      resolvedChannelId && {
        channelPins: {
          some: {
            channelId: resolvedChannelId,
          },
        },
      }),
  };

  const postInclude = {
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
      where: buildAccessiblePostPaywallWhereInput({ userId }),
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
  };

  let result: any;
  if (orderBy === OrderBy.LATEST_BOOKMARK) {
    const bookmarkResult = await searchPrisma(prisma.postBookmark, {
      where: {
        userId,
        post: {
          is: postWhere,
        },
      } as any,
      include: {
        post: {
          include: postInclude,
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      limit,
      cursor,
    });

    result = {
      ...bookmarkResult,
      items: bookmarkResult.items.map((bookmark: any) => bookmark.post),
    };
  } else if (onlyPinned && pinScope === 'user') {
    const pinnedResult = await searchPrisma(prisma.userPinnedPost, {
      where: {
        userId: authorId,
        post: {
          is: postWhere,
        },
      } as any,
      include: {
        post: {
          include: postInclude,
        },
      },
      orderBy: [{ pinnedAt: 'desc' }, { id: 'asc' }],
      limit,
      cursor,
    });

    result = {
      ...pinnedResult,
      items: pinnedResult.items.map((pinned: any) => pinned.post),
    };
  } else if (onlyPinned && pinScope === 'channel') {
    const pinnedResult = await searchPrisma(prisma.channelPinnedPost, {
      where: {
        channelId: resolvedChannelId,
        post: {
          is: postWhere,
        },
      } as any,
      include: {
        post: {
          include: postInclude,
        },
      },
      orderBy: [{ pinnedAt: 'desc' }, { id: 'asc' }],
      limit,
      cursor,
    });

    result = {
      ...pinnedResult,
      items: pinnedResult.items.map((pinned: any) => pinned.post),
    };
  } else {
    result = await searchPrisma(prisma.post, {
      where: postWhere,
      include: postInclude,
      orderBy: orderByValue as any,
      limit,
      cursor,
    });
  }

  const filteredItems = filterAccessiblePaywallsForPosts(result.items as any, userId);
  const postIds = filteredItems.map((post) => post.id);
  const lockedPaywalls = postIds.length
    ? await prisma.postPaywall.findMany({
        where: buildLockedPostPaywallWhereInput({ userId, postIds }),
        orderBy: [{ createdAt: 'asc' }],
        select: lockedPostPaywallSelect,
      })
    : [];
  const accessibleFileIds = collectAllAccessibleFileIdsFromPosts(filteredItems as any);
  const lockedThumbnailIds = collectLockedThumbnailFileIdsFromPaywalls(lockedPaywalls);
  const fileIds = [...new Set([...accessibleFileIds, ...lockedThumbnailIds])];
  const filesById = await buildSignedFilesById(fileIds, 120);
  const linkPreviewIds = collectDisplayLinkPreviewIdsFromPosts({
    accessiblePosts: filteredItems as any,
  });
  const linkPreviewsById = await fetchLinkPreviewsByIds(prisma, linkPreviewIds);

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
  const lockedPaywallsByPostId = buildLockedPaywallsByPostIdFromPaywalls(
    lockedPaywalls as any,
  );

  return {
    ...result,
    filesById,
    linkPreviewsById,
    codeHtmlsByPostId,
    paywallsByPostId,
    lockedPaywallsByPostId,
  };
};
