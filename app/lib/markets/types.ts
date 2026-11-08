import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';
import type { News } from '~/lib/warehouse/types/news/news.types';
import type { WarehouseItemsData } from '~/lib/warehouse/types/warehouse.types';

import type { MarketMixedPage } from './mixed-feed.types';

export type MarketOrder = 'market-cap' | 'volume' | 'gainers' | 'losers';
export type MarketVenue = { exchange: string; quote: string };
export type MarketRange = { from: number | null; to: number | null };
export type MarketListQuery = MarketVenue & {
  keyword: string;
  orderBy: MarketOrder;
  view: 'all' | 'watchlist';
  symbols: string[];
  cursor: string | null;
};
export type MarketDetailQuery = MarketVenue &
  MarketRange & {
    assetSlug?: string;
    tab: 'all' | 'posts' | 'news';
    postsCursor: string | null;
    newsCursor: string | null;
    mixedCursor?: string | null;
  };
export type MarketStorySummary = {
  id: string;
  title: string | null;
  previewText: string | null;
  lang: string;
  i18n: unknown;
  relatedAssets: string[];
  publishedAt: string;
};
export type MarketStoryMarker = {
  id: string;
  kind: 'post' | 'news';
  publishedAt: string;
};
export type MarketStoriesData = {
  scope: HomePostsScope;
  query: MarketDetailQuery;
  posts: HomePostsPage | null;
  news: WarehouseItemsData<News> | null;
  mixed?: MarketMixedPage | null;
  errors: { posts: boolean; news: boolean; mixed?: boolean };
};
export type MarketsAssetsData = {
  currency: string;
  scope: HomePostsScope;
  query: MarketListQuery;
  assets: WarehouseItemsData<CryptoAsset> | null;
  tickers: WarehouseTicker[];
  storiesBySymbol: Record<string, MarketStorySummary[]>;
  errors: { assets: boolean; tickers: boolean; stories: boolean };
};
export type MarketDetailData = Omit<MarketStoriesData, 'errors'> & {
  currency: string;
  asset: CryptoAsset;
  tickers: WarehouseTicker[];
  markers: MarketStoryMarker[];
  errors: MarketStoriesData['errors'] & { tickers: boolean; markers: boolean };
};
