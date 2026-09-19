import { createStreamedList } from '~/.server/lib/create-streamed-list';
import type { ChannelData } from '~/common/types/data.types';
import type { ExploreCategory, ExploreData } from '~/lib/explore/explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  exploreIssuesFilter,
  exploreSearchFilter,
  getExploreChannelSlugs,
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
  loadChannels: (args: {
    scope: HomePostsScope;
    signal: AbortSignal;
  }) => Promise<ChannelData[]>;
  loadPage: (args: {
    scope: HomePostsScope;
    filters: PostListFilters;
    signal: AbortSignal;
  }) => Promise<HomePostsPage>;
  reportError: (error: unknown, operation: string) => void | Promise<void>;
  timeoutMs?: number;
};

function emptyPage(): HomePostsPage {
  return {
    items: [],
    nextCursor: null,
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
    fetchedAt: Date.now(),
  };
}

/** Load only the active browse or search feed, retaining the post resource bundle. */
export async function loadExploreData(
  { scope, category, query: rawQuery, sort = 'recommended', signal }: ExploreLoadArgs,
  { loadChannels, loadPage, reportError, timeoutMs }: ExploreLoadDependencies,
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

  const selectedSlugs = getExploreChannelSlugs(category);
  let channels: ChannelData[];
  try {
    channels = await load('channels', (signal) => loadChannels({ scope, signal }));
  } catch {
    signal.throwIfAborted();
    return {
      mode: 'browse',
      scope,
      category,
      query,
      issues: null,
      issuesFilters: null,
      issuesError: true,
    };
  }
  // Only the public, active, non-link-only directory results may enter Explore.
  // Never send an empty channelSlugs filter: the posts service treats it as global.
  const accessibleSlugs = selectedSlugs.filter((slug) =>
    channels.some((channel) => channel.slug === slug),
  );
  if (!accessibleSlugs.length) {
    return {
      mode: 'browse',
      scope,
      category,
      query,
      issues: emptyPage(),
      issuesFilters: null,
      issuesError: false,
    };
  }

  const issuesFilters = exploreIssuesFilter(accessibleSlugs, query);
  const result = { mode: 'browse' as const, scope, category, query, issuesFilters };
  try {
    const issues = await load('issues', (signal) =>
      loadPage({ scope, filters: issuesFilters, signal }),
    );
    signal.throwIfAborted();
    return { ...result, issues, issuesError: false };
  } catch {
    signal.throwIfAborted();
    return { ...result, issues: null, issuesError: true };
  }
}
