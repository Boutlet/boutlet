import { createStreamedList } from '~/.server/lib/create-streamed-list';
import type { ChannelData } from '~/common/types/data.types';
import type { CuratedChannelSlug } from '~/lib/channels/curated-channels';
import type {
  ExploreCategory,
  ExploreData,
  ExploreDiscovery,
} from '~/lib/explore/explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  exploreDiscoveryFilter,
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

/** Resolve each section independently, retaining the normal post resource bundle. */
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
      discoveries: [],
      discoveryErrors: selectedSlugs,
    };
  }
  // Only the public, active, non-link-only directory results may enter Explore.
  // Never send an empty channelSlugs filter: the posts service treats it as global.
  const selectedChannels = selectedSlugs.flatMap((slug) => {
    const channel = channels.find((item) => item.slug === slug);
    return channel ? [{ channel, slug }] : [];
  });
  if (!selectedChannels.length) {
    return {
      mode: 'browse',
      scope,
      category,
      query,
      issues: emptyPage(),
      issuesFilters: null,
      issuesError: false,
      discoveries: [],
      discoveryErrors: [],
    };
  }

  const issuesFilters = exploreIssuesFilter(
    selectedChannels.map(({ slug }) => slug),
    query,
  );
  const issuesPromise = load('issues', (signal) =>
    loadPage({ scope, filters: issuesFilters, signal }),
  ).then(
    (issues) => ({ issues, issuesError: false }),
    () => {
      signal.throwIfAborted();
      return { issues: null, issuesError: true };
    },
  );
  const discoveriesPromise = Promise.all(
    selectedChannels.map(async ({ channel, slug }) => {
      const filters = exploreDiscoveryFilter(slug, query);
      try {
        const page = await load(`discovery.${slug}`, (signal) =>
          loadPage({ scope, filters, signal }),
        );
        return { discovery: { channel, filters, page }, error: null };
      } catch {
        signal.throwIfAborted();
        return { discovery: null, error: slug };
      }
    }),
  );
  const [{ issues, issuesError }, discoveryResults] = await Promise.all([
    issuesPromise,
    discoveriesPromise,
  ]);
  signal.throwIfAborted();
  const discoveries: ExploreDiscovery[] = [];
  const discoveryErrors: CuratedChannelSlug[] = [];
  for (const result of discoveryResults) {
    if (result.discovery) discoveries.push(result.discovery);
    if (result.error) discoveryErrors.push(result.error);
  }
  return {
    mode: 'browse',
    scope,
    category,
    query,
    issues,
    issuesFilters,
    issuesError,
    discoveries,
    discoveryErrors,
  };
}
