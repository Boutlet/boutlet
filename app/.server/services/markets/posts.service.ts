import { ChannelMemberStatus, PostStatus, PostType, type Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { MARKET_STORIES_PAGE_SIZE } from '~/lib/markets/queries';
import type {
  MarketRange,
  MarketStoryMarker,
  MarketStorySummary,
} from '~/lib/markets/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { toHomePostsPage } from '../posts/home-posts.dto';
import { searchPostsList } from '../posts/posts-list.service';
import { buildBlockedAuthorFilter } from '../posts/utils/build-blocked-author-filter';
import { buildChannelPostAccessFilter } from '../posts/utils/build-channel-post-access-filter';
import { toMarketStorySummary } from './market-story.dto';

export function loadMarketPosts({
  scope,
  symbol,
  range,
  cursor,
  signal,
  theme = 'dark',
}: {
  scope: HomePostsScope;
  symbol?: string;
  range?: MarketRange;
  cursor?: string | null;
  signal: AbortSignal;
  theme?: 'light' | 'dark';
}) {
  signal.throwIfAborted();
  return searchPostsList({
    userId: scope.viewerId ?? undefined,
    relatedAssets: symbol ? [symbol] : undefined,
    orderBy: symbol ? 'desc' : 'weekly-engagement-desc',
    additionalWhere: {
      // Existing posts use editorial categories; explicit asset links provide
      // market relevance until a dedicated crypto category is populated.
      ...(!symbol && {
        OR: [{ categories: { has: 'crypto' } }, { relatedAssets: { isEmpty: false } }],
      }),
      ...(range?.from !== null &&
        range?.from !== undefined &&
        range.to !== null && {
          publishedAt: { gte: new Date(range.from), lt: new Date(range.to) },
        }),
    },
    cursor,
    limit: MARKET_STORIES_PAGE_SIZE,
    theme,
    signal,
  }).then((result) => {
    signal.throwIfAborted();
    return toHomePostsPage(result);
  });
}

async function accessibleMarketPostWhere(
  scope: HomePostsScope,
  symbols: string[],
  signal: AbortSignal,
): Promise<Prisma.PostWhereInput> {
  signal.throwIfAborted();
  const userId = scope.viewerId ?? undefined;
  const memberships = userId
    ? await prisma.channelMember.findMany({
        where: { userId, status: ChannelMemberStatus.ACTIVE },
        select: { channelId: true },
      })
    : [];
  signal.throwIfAborted();
  return {
    status: PostStatus.PUBLISHED,
    type: { not: PostType.PORTFOLIO },
    publishedAt: { not: null },
    relatedAssets: { hasSome: symbols },
    AND: [
      buildBlockedAuthorFilter(userId),
      buildChannelPostAccessFilter({
        userId,
        accessibleChannelIds: memberships.map((member) => member.channelId),
      }),
    ],
  };
}

/** One small batch for the directory, without hydrating full documents per symbol. */
export async function loadMarketRowStories(
  scope: HomePostsScope,
  symbols: string[],
  signal: AbortSignal,
): Promise<Record<string, MarketStorySummary>> {
  if (symbols.length === 0) return {};
  const rows = await prisma.post.findMany({
    where: await accessibleMarketPostWhere(scope, symbols, signal),
    orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    take: 200,
    select: {
      id: true,
      title: true,
      previewText: true,
      lang: true,
      i18n: true,
      relatedAssets: true,
      publishedAt: true,
    },
  });
  signal.throwIfAborted();
  const requested = new Set(symbols);
  const stories: Record<string, MarketStorySummary> = {};
  for (const post of rows) {
    for (const symbol of post.relatedAssets) {
      if (!requested.has(symbol) || stories[symbol] || !post.publishedAt) continue;
      stories[symbol] = toMarketStorySummary(post);
    }
  }
  return stories;
}

/** Independent of the selected candle, so choosing one never removes chart markers. */
export async function loadMarketPostMarkers(
  scope: HomePostsScope,
  symbol: string,
  signal: AbortSignal,
): Promise<MarketStoryMarker[]> {
  const posts = await prisma.post.findMany({
    where: await accessibleMarketPostWhere(scope, [symbol], signal),
    orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    take: 100,
    select: { id: true, publishedAt: true },
  });
  signal.throwIfAborted();
  return posts.flatMap((post) =>
    post.publishedAt
      ? [
          {
            id: post.id,
            kind: 'post' as const,
            publishedAt: post.publishedAt.toISOString(),
          },
        ]
      : [],
  );
}
