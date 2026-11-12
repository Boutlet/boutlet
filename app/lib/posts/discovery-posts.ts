import type { PostListFilters } from './post-list';

export type DiscoverySort = 'recommended' | 'latest' | 'popular';
export type DiscoveryType = 'all' | 'post' | 'stories' | 'recruitment' | 'signal';
export type DiscoveryTopic =
  | 'all'
  | 'crypto'
  | 'finance'
  | 'crypto-economy'
  | 'ai'
  | 'society';
export type DiscoveryTopicOption = { value: DiscoveryTopic; label: string };
export const DISCOVERY_TOPIC_OPTIONS = [
  { value: 'all', label: 'explore.all_934dd' },
  { value: 'crypto', label: 'explore.topicCrypto' },
  { value: 'finance', label: 'explore.topicFinance' },
  { value: 'ai', label: 'explore.topicAi' },
  { value: 'society', label: 'explore.topicSociety' },
] as const satisfies readonly DiscoveryTopicOption[];
export type DiscoveryPostFilters = {
  surface: 'home' | 'explore' | 'search' | 'channel' | 'sidebar';
  sort?: DiscoverySort;
  type?: DiscoveryType;
  topic?: DiscoveryTopic;
  openOnly?: boolean;
  rewardOnly?: boolean;
  keyword?: string;
  channelId?: string;
  channelSlug?: string;
  relatedAssets?: string[];
  summary?: boolean;
  authorId?: string;
  connectedToPostId?: string;
  connectedPostType?: 'all' | 'mission' | 'signal' | 'quote';
  hasAssets?: boolean;
  recentDays?: number;
};
export type DiscoveryFeedSelection = {
  sort: DiscoverySort;
  type: Exclude<DiscoveryType, 'stories'>;
  topic: DiscoveryTopic;
  openOnly: boolean;
  rewardOnly: boolean;
};
export const DEFAULT_DISCOVERY_SELECTION: DiscoveryFeedSelection = {
  sort: 'recommended',
  type: 'all',
  topic: 'all',
  openOnly: false,
  rewardOnly: false,
};
export function getDiscoverySelection(
  params: URLSearchParams,
  defaultSort: DiscoverySort = DEFAULT_DISCOVERY_SELECTION.sort,
): DiscoveryFeedSelection {
  const sort = params.get('sort');
  const type = params.get('type');
  const topic = params.get('topic') ?? params.get('category');
  const selection: DiscoveryFeedSelection = {
    sort:
      sort === 'recommended' || sort === 'latest' || sort === 'popular'
        ? sort
        : defaultSort,
    type: type === 'post' || type === 'recruitment' || type === 'signal' ? type : 'all',
    topic:
      topic === 'crypto' || topic === 'finance' || topic === 'ai' || topic === 'society'
        ? topic
        : topic === 'trading'
          ? 'crypto'
          : 'all',
    openOnly: false,
    rewardOnly: false,
  };
  if (selection.type === 'recruitment') {
    selection.openOnly = params.get('openOnly') === 'true';
    selection.rewardOnly = params.get('rewardOnly') === 'true';
  }
  return selection;
}
export function updateDiscoveryParams(
  current: URLSearchParams,
  patch: Partial<DiscoveryFeedSelection>,
  defaultSort: DiscoverySort = DEFAULT_DISCOVERY_SELECTION.sort,
) {
  const defaults = { ...DEFAULT_DISCOVERY_SELECTION, sort: defaultSort };
  const selection = { ...getDiscoverySelection(current, defaultSort), ...patch };
  if (selection.type !== 'recruitment') {
    selection.openOnly = false;
    selection.rewardOnly = false;
  }
  const params = new URLSearchParams(current);
  params.delete('category');
  params.delete('cursor');
  for (const key of Object.keys(defaults) as (keyof DiscoveryFeedSelection)[]) {
    if (selection[key] === defaults[key]) params.delete(key);
    else params.set(key, String(selection[key]));
  }
  return params;
}
/** Opt into discovery explicitly; profile, bookmark and connection filters remain legacy. */
export function discoveryPostListFilter(
  discovery: DiscoveryPostFilters,
  limit = 20,
): PostListFilters {
  return { limit, excludeBlockedUsers: true, discovery };
}
export function discoveryFeedFilter(
  surface: 'home' | 'search' | 'channel',
  selection: DiscoveryFeedSelection,
  extra: Pick<DiscoveryPostFilters, 'keyword' | 'channelSlug'> = {},
) {
  return discoveryPostListFilter({ surface, ...selection, ...extra });
}
