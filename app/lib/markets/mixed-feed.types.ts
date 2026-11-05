import type { SafePost } from '~/common/types/data.types';
import type { ListPage } from '~/lib/lists/types';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { News } from '~/lib/warehouse/types/news/news.types';

import type { MarketRange } from './types';

export const MARKET_MIXED_VERSION = 1;

export type MarketMixedStory =
  | { id: string; kind: 'post'; publishedAt: string | null; post: SafePost }
  | { id: string; kind: 'news'; publishedAt: string; news: News };

export type MarketMixedPage = ListPage<MarketMixedStory, HomePostsResources> & {
  snapshotId: string;
  expiresAt: number;
  /** Rehydrate this frozen page on invalidation without creating a new head. */
  pageCursor?: string;
};

/** Kept under lists for session resets, separate from raw post cache entries. */
export const marketMixedKey = (
  scope: HomePostsScope,
  symbol: string,
  range?: MarketRange,
) =>
  [
    'lists',
    'market-mixed',
    scope,
    symbol,
    { from: range?.from ?? null, to: range?.to ?? null },
    MARKET_MIXED_VERSION,
  ] as const;
