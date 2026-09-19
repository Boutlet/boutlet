import {
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';
import {
  getHomeFeedSort,
  type HomeFeedSort,
  homePostsFilter,
} from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

import { EXPLORE_CATEGORIES, type ExploreCategory } from './explore.types';

export const EXPLORE_QUERY_MAX_LENGTH = 120;

export function getExploreParams(searchParams: URLSearchParams) {
  const categoryValue = searchParams.get('category');
  const category: ExploreCategory =
    EXPLORE_CATEGORIES.find(({ value }) => value === categoryValue)?.value ?? 'all';
  const query = (searchParams.get('q') ?? '').trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
  const sort = getHomeFeedSort(searchParams.get('sort'));
  return { category, query, sort };
}

export function getExploreChannelSlugs(category: ExploreCategory): CuratedChannelSlug[] {
  switch (category) {
    case 'society':
      return ['why-trending'];
    case 'trading':
      return ['crypto-research', 'onchain-lounge'];
    case 'ai':
      return ['ai-frontier'];
    default:
      return CURATED_CHANNELS.map(({ slug }) => slug);
  }
}

export function exploreIssuesFilter(
  channelSlugs: CuratedChannelSlug[],
  query: string,
): PostListFilters {
  return {
    channelSlugs,
    orderBy: 'weekly-engagement-desc',
    limit: 3,
    excludeBlockedUsers: true,
    ...(query ? { keyword: query } : {}),
  };
}

export function exploreDiscoveryFilter(
  channelSlug: CuratedChannelSlug,
  query: string,
): PostListFilters {
  return {
    channelSlug,
    orderBy: 'weekly-engagement-desc',
    limit: 1,
    excludeBlockedUsers: true,
    ...(query ? { keyword: query } : {}),
  };
}

/** Search all accessible posts, independently of the curated browse categories. */
export function exploreSearchFilter(
  query: string,
  sort: HomeFeedSort = 'recommended',
): PostListFilters {
  return { ...homePostsFilter(sort), keyword: query };
}
