import type { ChannelData } from '~/common/types/data.types';
import type {
  HomeFeedSort,
  HomePostsPage,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

export const EXPLORE_CATEGORIES = [
  { value: 'all', label: '전체' },
  { value: 'society', label: '사회, 트렌드' },
  { value: 'trading', label: '트레이딩' },
  { value: 'ai', label: 'AI' },
] as const;

export type ExploreCategory = (typeof EXPLORE_CATEGORIES)[number]['value'];

export type ExploreDiscovery = {
  channel: ChannelData;
  filters: PostListFilters;
  page: HomePostsPage;
};

export type ExploreBrowseData = {
  mode: 'browse';
  scope: HomePostsScope;
  category: ExploreCategory;
  query: string;
  issues: HomePostsPage | null;
  issuesFilters: PostListFilters | null;
  issuesError: boolean;
  discoveries: ExploreDiscovery[];
  discoveryErrors: string[];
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
