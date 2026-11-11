import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  type DiscoveryFeedSelection,
  type DiscoverySort,
  getDiscoverySelection,
  updateDiscoveryParams,
} from '~/lib/posts/discovery-posts';
export type ChannelFeedSort = DiscoverySort;
const DEFAULT_CHANNEL_FEED_SORT = 'latest';

/** Channels already define the topic; only post type and ordering narrow their feed. */
export function getChannelFeedSelection(params: URLSearchParams): DiscoveryFeedSelection {
  const { sort, type } = getDiscoverySelection(params, DEFAULT_CHANNEL_FEED_SORT);
  return { ...DEFAULT_DISCOVERY_SELECTION, sort, type };
}
export function updateChannelFeedParams(
  current: URLSearchParams,
  patch: Partial<DiscoveryFeedSelection>,
) {
  return updateDiscoveryParams(
    current,
    { ...patch, topic: 'all', openOnly: false, rewardOnly: false },
    DEFAULT_CHANNEL_FEED_SORT,
  );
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
