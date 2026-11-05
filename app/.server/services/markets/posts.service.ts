import { ChannelMemberStatus, PostStatus, PostType, type Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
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
import { selectMarketRowStories } from './select-market-row-stories';

export function loadMarketPosts({
  scope,
  symbol,
  range,
  cursor,
  signal,
  theme = 'dark',
}: {
  scope: HomePostsScope;
  symbol: string;
  range?: MarketRange;
  cursor?: string | null;
  signal: AbortSignal;
  theme?: 'light' | 'dark';
}) {
  signal.throwIfAborted();
  return searchPostsList({
    userId: scope.viewerId ?? undefined,
    relatedAssets: [symbol],
    orderBy: 'desc',
    additionalWhere: {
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

export async function accessibleMarketPostWhere(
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

/** Small preview batches, narrowed as each symbol receives its two latest stories. */
export async function loadMarketRowStories(
  scope: HomePostsScope,
  symbols: string[],
  signal: AbortSignal,
): Promise<Record<string, MarketStorySummary[]>> {
  if (symbols.length === 0) return {};
  const stories = await selectMarketRowStories({
    reader: prisma.post,
    where: await accessibleMarketPostWhere(scope, symbols, signal),
    symbols,
    signal,
  });
  return sanitizeNsfwPayload(stories);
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
