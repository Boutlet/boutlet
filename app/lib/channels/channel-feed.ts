import type { PostListFilters } from '~/lib/posts/post-list';

export type ChannelFeedSort = 'recommended' | 'latest';

export function getChannelFeedSort(value: string | null): ChannelFeedSort {
  return value === 'latest' ? 'latest' : 'recommended';
}

export function channelPostsFilter(slug: string, sort: ChannelFeedSort): PostListFilters {
  return {
    channelSlug: slug,
    orderBy: sort === 'latest' ? 'desc' : 'weekly-engagement-desc',
    limit: 20,
    excludeBlockedUsers: true,
  };
}
