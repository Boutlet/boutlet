import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  type DiscoveryFeedSelection,
} from '~/lib/posts/discovery-posts';
import { getHomeFeedSort, type HomeFeedSort } from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

import { EXPLORE_CATEGORIES, type ExploreCategory } from './explore.types';

export const EXPLORE_QUERY_MAX_LENGTH = 120;
export const EXPLORE_ISSUES_LIMIT = 20;
export const EXPLORE_RECRUITMENTS_LIMIT = 20;
export const EXPLORE_AUTO_LOAD_LIMIT = 100;

/** Classification aliases are shared by both discovery lists.
 * Channel fallback is reserved for posts the Worker has not classified yet. */
export const EXPLORE_TOPIC_DEFINITIONS = {
  crypto: {
    categories: [
      'cryptocurrency',
      'crypto',
      'bitcoin',
      'ethereum',
      'blockchain',
      'web3',
      'defi',
      'nft',
      'altcoins',
      'stablecoins',
      'digital-assets',
      'crypto-market',
      'onchain-analysis',
      'crypto-signal',
    ],
    tags: [
      '비트코인',
      '이더리움',
      '암호화폐',
      '가상자산',
      '크립토',
      'ビットコイン',
      'イーサリアム',
      '暗号資産',
      'bitcoin',
      'ethereum',
      'crypto',
      'BTC',
      'ETH',
    ],
    channelSlugs: ['crypto-signal', 'onchain-madang'],
  },
  finance: {
    categories: [
      'stocks',
      'stock-market',
      'equities',
      'investing',
      'finance',
      'economics',
      'macroeconomics',
      'monetary-policy',
      'interest-rates',
      'forex',
      'bonds',
      'etf',
      'real-estate',
      'commodities',
    ],
    tags: [
      '주식',
      '경제',
      '금리',
      '증시',
      '거시경제',
      '株式',
      '経済',
      '金利',
      'stocks',
      'economy',
      'finance',
      'nasdaq',
      '코스피',
    ],
    channelSlugs: [],
  },
  ai: {
    categories: [
      'ai',
      'artificial-intelligence',
      'machine-learning',
      'llm',
      'generative-ai',
      'technology',
      'software',
      'software-development',
      'developer-tools',
      'programming',
      'robotics',
      'startups',
      'tech',
    ],
    tags: [
      'AI',
      'ai',
      '인공지능',
      '기술',
      '개발',
      '生成AI',
      '人工知能',
      'テクノロジー',
      'LLM',
      'ChatGPT',
      '개발자',
    ],
    channelSlugs: ['ai-frontier', 'dev-hub', 'indie-launch'],
  },
  society: {
    categories: [
      'society',
      'culture',
      'social-trends',
      'politics',
      'policy',
      'education',
      'work',
      'workplace',
      'lifestyle',
      'entertainment',
      'sports',
      'media',
      'community',
      'social-issues',
      'labor-market',
    ],
    tags: [
      '사회',
      '문화',
      '정치',
      '교육',
      '트렌드',
      '社会',
      '文化',
      '政治',
      '教育',
      'society',
      'culture',
    ],
    channelSlugs: ['why-trending'],
  },
} as const satisfies Record<
  Exclude<ExploreCategory, 'all'>,
  {
    categories: readonly string[];
    tags: readonly string[];
    channelSlugs: readonly string[];
  }
>;

export function getExploreParams(searchParams: URLSearchParams) {
  // Preserve old shared Explore URLs after replacing the trading category.
  const value = searchParams.get('topic') ?? searchParams.get('category');
  const categoryValue = value === 'trading' ? 'crypto' : value;
  const category: ExploreCategory =
    EXPLORE_CATEGORIES.find(({ value }) => value === categoryValue)?.value ?? 'all';
  const query = (searchParams.get('q') ?? '').trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
  const sort = getHomeFeedSort(searchParams.get('sort'));
  return { category, query, sort };
}

/** Search uses the same sort/type/topic policy as the home feed. */
export function exploreSearchFilter(
  query: string,
  sort: HomeFeedSort = 'recommended',
  selection: DiscoveryFeedSelection = DEFAULT_DISCOVERY_SELECTION,
): PostListFilters {
  return discoveryFeedFilter('search', { ...selection, sort }, { keyword: query });
}
