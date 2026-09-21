import type {
  HomeFeedSort,
  HomePostsPage,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

export const EXPLORE_CATEGORIES = [
  { value: 'all', label: 'explore.all_934dd' },
  { value: 'society', label: 'explore.societyTrends_a780a' },
  { value: 'trading', label: 'explore.trading_ef33b' },
  { value: 'ai', label: 'AI' },
] as const;

export type ExploreCategory = (typeof EXPLORE_CATEGORIES)[number]['value'];

export type ExploreBrowseData = {
  mode: 'browse';
  scope: HomePostsScope;
  category: ExploreCategory;
  query: string;
  issues: HomePostsPage | null;
  issuesFilters: PostListFilters | null;
  issuesError: boolean;
};

export type ExploreSearchData = {
  mode: 'search';
  scope: HomePostsScope;
  query: string;
  sort: HomeFeedSort;
  filters: PostListFilters;
  posts: HomePostsPage | null;
  postsError: boolean;
};

export type ExploreData = ExploreBrowseData | ExploreSearchData;
