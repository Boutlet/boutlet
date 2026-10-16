import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  type DiscoveryFeedSelection,
  type DiscoverySort,
  getDiscoverySelection,
  updateDiscoveryParams,
} from '~/lib/posts/discovery-posts';
export type ChannelFeedSort = DiscoverySort;
export function getChannelFeedSort(value: string | null): ChannelFeedSort {
  return value === 'latest' || value === 'popular' ? value : 'recommended';
}
/** Channels already define the topic; only post type and ordering narrow their feed. */
export function getChannelFeedSelection(params: URLSearchParams): DiscoveryFeedSelection {
  const { sort, type } = getDiscoverySelection(params);
  return { ...DEFAULT_DISCOVERY_SELECTION, sort, type };
}
export function updateChannelFeedParams(
  current: URLSearchParams,
  patch: Partial<DiscoveryFeedSelection>,
) {
  return updateDiscoveryParams(current, {
    ...patch,
    topic: 'all',
    openOnly: false,
    rewardOnly: false,
  });
}
export function channelPostsFilter(
  slug: string,
  sort: ChannelFeedSort,
  selection: DiscoveryFeedSelection = DEFAULT_DISCOVERY_SELECTION,
) {
  return discoveryFeedFilter(
    'channel',
    { ...DEFAULT_DISCOVERY_SELECTION, sort, type: selection.type },
    { channelSlug: slug },
  );
}
