import type { DiscoveryFeedSelection } from '~/lib/posts/discovery-posts';
import type {
  HomeFeedSort,
  HomePostsPage,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

export const EXPLORE_CATEGORIES = [
  { value: 'all', label: 'explore.all_934dd' },
  { value: 'crypto', label: 'explore.topicCrypto' },
  { value: 'finance', label: 'explore.topicFinance' },
  { value: 'ai', label: 'explore.topicAi' },
  { value: 'society', label: 'explore.topicSociety' },
] as const;

export type ExploreCategory = (typeof EXPLORE_CATEGORIES)[number]['value'];
export type ExploreSection = 'issues' | 'participation';
export type ExplorePostsRequest = {
  category: ExploreCategory;
  section: ExploreSection;
};
export type ExplorePostsResponse = {
  scope: HomePostsScope;
  request: ExplorePostsRequest;
  page: HomePostsPage;
};

export type ExploreBrowseData = {
  mode: 'browse';
  scope: HomePostsScope;
  category: ExploreCategory;
  query: string;
  issues: HomePostsPage | null;
  issuesError: boolean;
  participation: HomePostsPage | null;
  participationError: boolean;
};

export type ExploreSearchData = {
  mode: 'search';
  scope: HomePostsScope;
  query: string;
  sort: HomeFeedSort;
  selection?: DiscoveryFeedSelection;
  filters: PostListFilters;
  posts: HomePostsPage | null;
  postsError: boolean;
};

export type ExploreData = ExploreBrowseData | ExploreSearchData;
