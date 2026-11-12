import type { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';

import { readPostCurationSummaries } from '../curation/curation-summary.service';
import {
  buildAccessiblePostPaywallWhereInput,
  buildLockedPostPaywallWhereInput,
} from '../posts/utils/build-accessible-post-paywall-filter';
import {
  buildMergedCodeHtmlsByDocuments,
  parsePostDocumentStructure,
} from '../posts/utils/build-code-htmls';
import { fetchLinkPreviewsByIds } from '../posts/utils/build-link-previews-by-id';
import { buildPostBoutContexts } from '../posts/utils/build-post-bout-context';
import {
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByPostId,
  collectAllAccessibleFileIdsFromPosts,
  collectLockedThumbnailFileIdsFromPaywalls,
  filterAccessiblePaywallsForPosts,
} from '../posts/utils/build-post-paywall-bundle';
import { buildPostQuoteContexts } from '../posts/utils/build-post-quote-context';
import { buildPostReactionSummaries } from '../posts/utils/build-post-reaction-summaries';
import { buildSignedFilesById } from '../posts/utils/build-signed-files-by-id';
import { collectDisplayLinkPreviewIdsFromPosts } from '../posts/utils/collect-link-preview-ids';
import { maskPremiumPostDocumentIfLocked } from '../posts/utils/paywall-free-unlock';
import {
  lockedPostPaywallSelect,
  postPaywallOptionSelect,
} from '../posts/utils/post-paywall-select';
import {
  postCurationPoolSummarySelect,
  publicPostScalarSelect,
} from '../posts/utils/post-response-select';

/** Candidate IDs have already passed current access checks; authorization is reapplied in the SELECT. */
export async function hydrateDiscoveryRows(
  ids: string[],
  postWhere: Prisma.PostWhereInput,
  options: {
    userId?: string;
    theme?: 'light' | 'dark';
    accessibleChannelIds?: string[];
    summary?: boolean;
    metadataOnly?: boolean;
  },
) {
  const { userId, theme = 'dark', accessibleChannelIds, summary = false } = options;
  const now = new Date();
  if (options.metadataOnly) {
    const rows = ids.length
      ? await prisma.post.findMany({
          where: { AND: [postWhere, { id: { in: ids } }] },
          select: { id: true, categories: true, tags: true, relatedAssets: true },
        })
      : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    return {
      cursor: null as string | null,
      items: ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])) as any[],
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    };
  }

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

  const posts = ids.length
    ? await prisma.post.findMany({
        where: { AND: [postWhere, { id: { in: ids } }] },
        select: {
          ...postSelect,
          ...(summary
            ? { document: { select: { id: true, structure: true } }, paywalls: false }
            : {}),
        } as Prisma.PostSelect,
      })
    : [];
  const byId = new Map(posts.map((post) => [post.id, post]));
  const result = {
    cursor: null as string | null,
    items: ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])),
  };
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
  // Context builders require a real document; summary responses do not need its body resources.
  const resourceItems = summary
    ? filteredItems.map((post) => ({ ...post, document: null, paywalls: [] }))
    : filteredItems;
  const accessibleFileIds = collectAllAccessibleFileIdsFromPosts(resourceItems as any);
  const lockedThumbnailIds = collectLockedThumbnailFileIdsFromPaywalls(lockedPaywalls);
  const fileIds = [...new Set([...accessibleFileIds, ...lockedThumbnailIds])];
  const filesById = await buildSignedFilesById(fileIds, 120);
  const linkPreviewIds = collectDisplayLinkPreviewIdsFromPosts({
    accessiblePosts: resourceItems as any,
  });
  const linkPreviewsById = await fetchLinkPreviewsByIds(prisma, linkPreviewIds);

  const codeHtmlEntries = await Promise.all(
    (summary ? [] : filteredItems).map(async (filteredPost) => {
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
        ...(summary ? { document: null } : {}),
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
}
