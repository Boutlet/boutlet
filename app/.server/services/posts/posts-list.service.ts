import {
  ChannelMemberStatus,
  ChannelStatus,
  ChannelVisibility,
  PostStatus,
  PostType,
  type Prisma,
} from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import {
  ForbiddenException,
  InvalidException,
  NotFoundException,
} from '~/.server/lib/exceptions';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import { DAY, OrderBy } from '~/common/constants';

import { channelPreviewSelect } from '../channels/channels.service';
import { readPostCurationSummaries } from '../curation/curation-summary.service';
import { userPreviewSelect } from '../users/user.service';
import {
  buildAccessiblePostPaywallWhereInput,
  buildLockedPostPaywallWhereInput,
} from './utils/build-accessible-post-paywall-filter';
import { buildBlockedAuthorFilter } from './utils/build-blocked-author-filter';
import { buildChannelPostAccessFilter } from './utils/build-channel-post-access-filter';
import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from './utils/build-code-htmls';
import {
  buildDirectConnectedPostWhere,
  type ConnectedPostType,
} from './utils/build-connected-post-where';
import { fetchLinkPreviewsByIds } from './utils/build-link-previews-by-id';
import { buildPostBoutContexts } from './utils/build-post-bout-context';
import { buildPostKeywordFilter } from './utils/build-post-keyword-filter';
import {
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByPostId,
  collectAllAccessibleFileIdsFromPosts,
  collectLockedThumbnailFileIdsFromPaywalls,
  filterAccessiblePaywallsForPosts,
} from './utils/build-post-paywall-bundle';
import { buildPostQuoteContexts } from './utils/build-post-quote-context';
import { buildPostReactionSummaries } from './utils/build-post-reaction-summaries';
import { buildQuotePostPolicy } from './utils/build-quote-post-policy';
import { buildSignedFilesById } from './utils/build-signed-files-by-id';
import { collectDisplayLinkPreviewIdsFromPosts } from './utils/collect-link-preview-ids';
import { maskPremiumPostDocumentIfLocked } from './utils/paywall-free-unlock';
import {
  lockedPostPaywallSelect,
  postPaywallOptionSelect,
} from './utils/post-paywall-select';
import {
  postCurationPoolSummarySelect,
  publicPostScalarSelect,
} from './utils/post-response-select';
import { readConnectedPostTarget } from './utils/read-connected-post-target';
import { selectEngagementPostIds } from './utils/select-engagement-posts';
import {
  getEngagementWindowDays,
  selectWindowedPostIds,
} from './utils/select-windowed-posts';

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
      id: true,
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
  connectedToPostId?: string;
  connectedPostType?: ConnectedPostType;
  userId?: string; // 조회하는 유저의 ID
  channelId?: string;
  channelSlug?: string;
  channelSlugs?: string[];
  bannedChannelSlugs?: string[];
  onlyArticleChannelSlugs?: string[];
  authorId?: string;
  excludeBlockedUsers?: boolean; // 기본 true, 사용자 페이지에서는 false
  relatedAssets?: string[];
  onlyBookmarked?: boolean;
  onlyPinned?: boolean;
  pinScope?: 'user' | 'channel';
  keyword?: string;
  theme?: 'light' | 'dark';
  /** Only engagement-desc is web-only; other sorts match the posts API. */
  orderBy?:
    | 'desc'
    | 'asc'
    | 'latest-bookmark'
    | 'reaction-comment-desc'
    | 'weekly-engagement-desc'
    | 'three-day-engagement-desc'
    | 'engagement-desc';
  /** @web-only curated/trending feeds — not in boutlet-server */
  recentDays?: number;
  limit?: number;
  cursor?: string | null;
  signal?: AbortSignal;
  /** Server-only discovery constraints, reapplied before hydrating post resources. */
  additionalWhere?: Prisma.PostWhereInput;
}

export const searchPostsList = async ({
  connectedToPostId,
  connectedPostType,
  userId,
  channelId,
  channelSlug,
  channelSlugs,
  bannedChannelSlugs,
  onlyArticleChannelSlugs,
  authorId,
  excludeBlockedUsers = true,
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
  signal,
  additionalWhere,
}: SearchPostsListArgs) => {
  if (connectedPostType !== undefined && !connectedToPostId) {
    throw new InvalidException('connectedPostType requires connectedToPostId');
  }
  if (
    connectedToPostId &&
    (connectedToPostId.length > 32 ||
      !connectedToPostId.trim() ||
      !['all', 'mission', 'signal', 'quote'].includes(connectedPostType ?? 'all') ||
      !['asc', 'desc'].includes(orderBy) ||
      onlyPinned ||
      onlyBookmarked)
  ) {
    throw new InvalidException('Invalid connected post filters');
  }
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
  const windowDays = getEngagementWindowDays(orderBy);
  if (windowDays && onlyPinned)
    throw new InvalidException('Windowed sorting cannot be combined with pinned sorting');

  if (
    orderBy === 'engagement-desc' &&
    (!recentDays || !(channelId || channelSlug) || cursor || onlyPinned || onlyBookmarked)
  ) {
    throw new InvalidException(
      'engagement-desc requires one channel and recentDays, without pagination, pins or bookmarks',
    );
  }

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

  if (channelSlugs?.length && (channelId || channelSlug)) {
    throw new InvalidException(
      'channelSlugs cannot be used with channelId or channelSlug',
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

  const now = new Date();
  const connectedPolicy = buildQuotePostPolicy({ userId, accessibleChannelIds, now });
  const connectedTarget = connectedToPostId
    ? await readConnectedPostTarget(prisma, connectedToPostId, connectedPolicy)
    : null;
  const connectedWhere = connectedTarget
    ? buildDirectConnectedPostWhere(connectedTarget, connectedPolicy, connectedPostType)
    : null;

  // 채널 검증
  let resolvedChannelIds: string[] | undefined;
  let resolvedChannelSlug: string | undefined;

  const resolveAccessibleChannels = async (
    channels: Array<{
      id: string;
      status: ChannelStatus;
      visibility: ChannelVisibility;
      slug: string;
    }>,
    isSingleChannel: boolean,
  ) => {
    for (const channel of channels) {
      if (
        channel.status !== ChannelStatus.ACTIVE &&
        channel.status !== ChannelStatus.DELETED
      ) {
        throw new ForbiddenException('Inactive channel cannot be used');
      }
    }

    const privateChannelIds = channels
      .filter((channel) => channel.visibility === ChannelVisibility.PRIVATE)
      .map((channel) => channel.id);
    const memberChannelIds =
      userId && privateChannelIds.length
        ? new Set(
            (
              await prisma.channelMember.findMany({
                where: {
                  userId,
                  channelId: { in: privateChannelIds },
                  status: ChannelMemberStatus.ACTIVE,
                },
                select: { channelId: true },
              })
            ).map((membership) => membership.channelId),
          )
        : new Set<string>();

    if (isSingleChannel) {
      const channel = channels[0];
      if (channel.visibility === ChannelVisibility.PRIVATE) {
        if (!userId) {
          return null;
        }
        if (!memberChannelIds.has(channel.id)) {
          throw new ForbiddenException('Private channel posts are not accessible');
        }
      }
      return [channel];
    }

    return channels.filter((channel) => {
      if (channel.visibility !== ChannelVisibility.PRIVATE) {
        return true;
      }
      return userId ? memberChannelIds.has(channel.id) : false;
    });
  };

  if (channelSlugs?.length) {
    const uniqueSlugs = [...new Set(channelSlugs)];
    const channels = await prisma.channel.findMany({
      where: { slug: { in: uniqueSlugs } },
      select: { id: true, status: true, visibility: true, slug: true },
    });
    const foundSlugs = new Set(channels.map((channel) => channel.slug));
    if (uniqueSlugs.some((slug) => !foundSlugs.has(slug))) {
      throw new NotFoundException('Channel not found');
    }

    const accessibleChannels = await resolveAccessibleChannels(
      channels,
      uniqueSlugs.length === 1,
    );
    if (!accessibleChannels?.length) {
      return {
        items: [],
        cursor: 'NOT_ACCESSIBLE',
      };
    }

    resolvedChannelIds = accessibleChannels.map((channel) => channel.id);
    if (accessibleChannels.length === 1) {
      resolvedChannelSlug = accessibleChannels[0].slug;
    }
  } else if (channelId || channelSlug) {
    const channel = await prisma.channel.findUnique({
      where: channelId ? { id: channelId } : { slug: channelSlug! },
      select: { id: true, status: true, visibility: true, slug: true },
    });
    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    const accessibleChannels = await resolveAccessibleChannels([channel], true);
    if (!accessibleChannels?.length) {
      return {
        items: [],
        cursor: 'NOT_ACCESSIBLE',
      };
    }

    resolvedChannelIds = [accessibleChannels[0].id];
    resolvedChannelSlug = accessibleChannels[0].slug;
  }

  if (onlyPinned && pinScope === 'channel' && resolvedChannelIds?.length !== 1) {
    throw new InvalidException(
      'channelId, channelSlug, or a single channelSlug is required when onlyPinned is true with channel scope',
    );
  }

  const publishedAtSince = recentDays
    ? new Date(Date.now() - recentDays * DAY)
    : undefined;

  const postWhere = {
    ...(!connectedWhere && { type: { not: PostType.PORTFOLIO } }),
    status: PostStatus.PUBLISHED,
    publishedAt: publishedAtSince
      ? {
          not: null,
          gte: publishedAtSince,
          ...(orderBy === 'engagement-desc' ? { lte: new Date() } : {}),
        }
      : { not: null },
    AND: [
      ...(additionalWhere ? [additionalWhere] : []),
      ...(connectedWhere ? [connectedWhere] : []),
      buildBlockedAuthorFilter(userId, excludeBlockedUsers),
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
        ? resolvedChannelIds?.length === 1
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
    ...(resolvedChannelIds?.length && { channelId: { in: resolvedChannelIds } }),
    ...(relatedAssets && { relatedAssets: { hasSome: relatedAssets } }),
    ...buildPostKeywordFilter(keywordTrimmed),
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
      resolvedChannelIds?.length === 1 && {
        channelPins: {
          some: {
            channelId: resolvedChannelIds[0],
          },
        },
      }),
  };

  const postSelect = {
    ...publicPostScalarSelect,
    author: {
      select: {
        id: true,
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
  if (orderBy === 'engagement-desc') {
    const rankedIds = await selectEngagementPostIds({
      reader: prisma.post,
      where: postWhere as Prisma.PostWhereInput,
      limit: limit ?? 7,
      signal,
    });
    signal?.throwIfAborted();
    // Reapply publication, visibility and blocked-author filters when hydrating.
    const posts = rankedIds.length
      ? await prisma.post.findMany({
          where: { AND: [postWhere as Prisma.PostWhereInput, { id: { in: rankedIds } }] },
          select: postSelect as Prisma.PostSelect,
        })
      : [];
    const postsById = new Map(posts.map((post) => [post.id, post]));
    result = {
      cursor: null,
      items: rankedIds.flatMap((id) => {
        const post = postsById.get(id);
        return post ? [post] : [];
      }),
    };
  } else if (orderBy === OrderBy.LATEST_BOOKMARK) {
    const bookmarkWhere: Prisma.PostBookmarkWhereInput = {
      userId: userId!,
      post: { is: postWhere as Prisma.PostWhereInput },
    };
    const [bookmarkResult, totalCount] = await Promise.all([
      searchPrisma(prisma.postBookmark, {
        where: bookmarkWhere,
        include: { post: { select: postSelect } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        limit,
        cursor,
      }),
      // Count the same accessible bookmarks before applying pagination.
      prisma.postBookmark.count({ where: bookmarkWhere }),
    ]);

    result = {
      ...bookmarkResult,
      totalCount,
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
          select: postSelect,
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
        channelId: resolvedChannelIds![0],
        post: {
          is: postWhere,
        },
      } as any,
      include: {
        post: {
          select: postSelect,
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
  } else if (windowDays) {
    const ranked = await selectWindowedPostIds({
      windowDays,
      reader: prisma.post,
      where: postWhere as Prisma.PostWhereInput,
      limit,
      cursor,
      signal,
    });
    // Reapply access filters before hydrating documents and signing resources.
    const posts = ranked.ids.length
      ? await prisma.post.findMany({
          where: {
            AND: [postWhere as Prisma.PostWhereInput, { id: { in: ranked.ids } }],
          },
          select: postSelect as Prisma.PostSelect,
        })
      : [];
    const postsById = new Map(posts.map((post) => [post.id, post]));
    result = {
      cursor: ranked.cursor,
      items: ranked.ids.flatMap((id) => {
        const post = postsById.get(id);
        return post ? [post] : [];
      }),
    };
  } else {
    result = await searchPrisma(prisma.post, {
      where: postWhere,
      select: postSelect,
      orderBy: orderByValue as any,
      limit,
      cursor,
    });
  }

  if (connectedWhere) {
    result.totalCount = await prisma.post.count({
      where: postWhere as Prisma.PostWhereInput,
    });
  }

  const filteredItems = filterAccessiblePaywallsForPosts(result.items as any, userId).map(
    (post) => maskPremiumPostDocumentIfLocked(post as any),
  );
  const postIds = filteredItems.map((post) => post.id);
  const [curationSummaries, lockedPaywalls, reactionSummaries] = await Promise.all([
    readPostCurationSummaries(postIds),
    postIds.length
      ? prisma.postPaywall.findMany({
          where: buildLockedPostPaywallWhereInput({ userId, postIds }),
          orderBy: [{ createdAt: 'asc' }],
          select: lockedPostPaywallSelect,
        })
      : Promise.resolve([]),
    buildPostReactionSummaries(prisma, postIds, userId),
  ]);
  const boutContexts = await buildPostBoutContexts(prisma, filteredItems, {
    now,
    userId,
    accessibleChannelIds,
    lockedPaywallPostIds: new Set(lockedPaywalls.map((paywall) => paywall.postId)),
  });
  const quoteContexts = await buildPostQuoteContexts(
    prisma,
    filteredItems,
    boutContexts,
    {
      now,
      userId,
      accessibleChannelIds,
      lockedPaywallPostIds: new Set(lockedPaywalls.map((paywall) => paywall.postId)),
    },
  );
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
  const lockedPaywallsByPostId = await buildLockedPaywallsByPostIdFromPaywalls(
    lockedPaywalls as any,
    prisma,
  );

  return sanitizeNsfwPayload({
    ...result,
    items: filteredItems.map((post) => {
      const reactionSummary = reactionSummaries.get(post.id)!;
      return {
        ...post,
        boutContext: boutContexts.get(post.id) ?? null,
        quote: quoteContexts.get(post.id)?.quote ?? null,
        connectedPostCount: quoteContexts.get(post.id)?.connectedPostCount ?? 0,
        reactionSummary,
        curationSummary: curationSummaries.get(post.id) ?? null,
        reactionCount: reactionSummary.total,
        // Older consumers still accept this field; feed clients use the summary.
        reactions: [],
      };
    }),
    filesById,
    linkPreviewsById,
    codeHtmlsByPostId,
    paywallsByPostId,
    lockedPaywallsByPostId,
  });
};
