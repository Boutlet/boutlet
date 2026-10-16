import type { SafePost } from '~/common/types/data.types';
import type { PostsListResult, SignedFile } from '~/lib/api/posts/types/post.types';
import type { ListPage } from '~/lib/lists/types';

import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  type DiscoveryFeedSelection,
  type DiscoverySort,
} from './discovery-posts';

export const HOME_POSTS_PAGE_SIZE = 20;
export const HOME_POSTS_QUERY = {
  orderBy: 'weekly-engagement-desc',
  limit: HOME_POSTS_PAGE_SIZE,
  excludeBlockedUsers: true,
} as const;
export type HomeFeedSort = DiscoverySort;

export function getHomeFeedSort(value: string | null): HomeFeedSort {
  return value === 'latest' || value === 'popular' ? value : 'recommended';
}

export const homePostsFilter = (
  sort: HomeFeedSort,
  selection: DiscoveryFeedSelection = DEFAULT_DISCOVERY_SELECTION,
) => discoveryFeedFilter('home', { ...selection, sort });

export const HOME_POSTS_SCOPE_HEADER = 'X-Boutlet-List-Scope';

export type HomePostsScope = {
  viewerId: string | null;
  language: string;
};

export type HomePostsResources = Pick<
  PostsListResult,
  | 'filesById'
  | 'linkPreviewsById'
  | 'codeHtmlsByPostId'
  | 'paywallsByPostId'
  | 'lockedPaywallsByPostId'
>;
export type HomePostsPage = ListPage<SafePost, HomePostsResources>;
export type HomePostsMeta = { scope: HomePostsScope; fetchedAt: number };
export type HomePostsFilesResponse = {
  scope: HomePostsScope;
  filesById: Record<string, SignedFile>;
};

export const homePostsKey = (
  scope: HomePostsScope,
  sort: HomeFeedSort = 'recommended',
  selection: DiscoveryFeedSelection = DEFAULT_DISCOVERY_SELECTION,
) => ['lists', 'posts', scope, homePostsFilter(sort, selection)] as const;

export function isSameHomePostsScope(a: HomePostsScope, b: HomePostsScope) {
  return a.viewerId === b.viewerId && a.language === b.language;
}
