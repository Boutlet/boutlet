import { createStreamedList } from '~/.server/lib/create-streamed-list';
import type {
  ExploreCategory,
  ExploreData,
  ExplorePostsRequest,
} from '~/lib/explore/explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  exploreSearchFilter,
} from '~/lib/explore/explore-filters';
import type {
  HomeFeedSort,
  HomePostsPage,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

export type ExploreLoadArgs = {
  scope: HomePostsScope;
  category: ExploreCategory;
  query: string;
  sort?: HomeFeedSort;
  signal: AbortSignal;
};

type ExploreLoadDependencies = {
  loadDiscoveryPage: (args: {
    scope: HomePostsScope;
    request: ExplorePostsRequest;
    signal: AbortSignal;
  }) => Promise<HomePostsPage>;
  loadPage: (args: {
    scope: HomePostsScope;
    filters: PostListFilters;
    signal: AbortSignal;
  }) => Promise<HomePostsPage>;
  reportError: (error: unknown, operation: string) => void | Promise<void>;
  timeoutMs?: number;
};

/** Search is independent; browse sections resolve concurrently and fail independently. */
export async function loadExploreData(
  { scope, category, query: rawQuery, sort = 'recommended', signal }: ExploreLoadArgs,
  { loadDiscoveryPage, loadPage, reportError, timeoutMs }: ExploreLoadDependencies,
): Promise<ExploreData> {
  signal.throwIfAborted();
  const query = rawQuery.trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
  const load = <T>(operation: string, loader: (signal: AbortSignal) => Promise<T>) =>
    createStreamedList({
      signal,
      load: loader,
      timeoutMs,
      reportError: (error) => reportError(error, operation),
    });

  if (query) {
    const filters = exploreSearchFilter(query, sort);
    const search = { mode: 'search' as const, scope, query, sort, filters };
    try {
      const posts = await load('search', (signal) =>
        loadPage({ scope, filters, signal }),
      );
      signal.throwIfAborted();
      return { ...search, posts, postsError: false };
    } catch {
      signal.throwIfAborted();
      return { ...search, posts: null, postsError: true };
    }
  }

  const section = async (section: ExplorePostsRequest['section']) => {
    try {
      const page = await load(section, (signal) =>
        loadDiscoveryPage({ scope, request: { category, section }, signal }),
      );
      signal.throwIfAborted();
      return { page, error: false };
    } catch {
      signal.throwIfAborted();
      return { page: null, error: true };
    }
  };
  const [issues, bouts, missions] = await Promise.all([
    section('issues'),
    section('bout'),
    section('mission'),
  ]);
  signal.throwIfAborted();
  return {
    mode: 'browse',
    scope,
    category,
    query,
    issues: issues.page,
    issuesError: issues.error,
    bouts: bouts.page,
    boutsError: bouts.error,
    missions: missions.page,
    missionsError: missions.error,
  };
}
