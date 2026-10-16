import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  type DiscoveryFeedSelection,
  type DiscoverySort,
} from '~/lib/posts/discovery-posts';
export type ChannelFeedSort = DiscoverySort;
export function getChannelFeedSort(value: string | null): ChannelFeedSort {
  return value === 'latest' || value === 'popular' ? value : 'recommended';
}
export function channelPostsFilter(
  slug: string,
  sort: ChannelFeedSort,
  selection: DiscoveryFeedSelection = DEFAULT_DISCOVERY_SELECTION,
) {
  return discoveryFeedFilter('channel', { ...selection, sort }, { channelSlug: slug });
}
