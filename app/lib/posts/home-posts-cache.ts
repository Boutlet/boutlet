import { matchQuery, type QueryClient, type QueryFilters } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import {
  createListCacheActions,
  type ListOperation,
} from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import {
  createMarketMixedPostActions,
  type PostCacheScope,
} from '~/lib/markets/mixed-feed-cache';

import {
  fetchPostListPage,
  ListScopeChangedError,
  refreshHomePostFiles,
} from './home-posts.api';
import {
  HOME_POSTS_QUERY,
  homePostsFilter,
  type HomePostsPage,
  type HomePostsScope,
} from './home-posts.types';
import { type PostListFilters, postListKey } from './post-list';
import { consumePostListBootstrap } from './post-list-refresh';

type Resources = HomePostsPage['resources'];

export function postListOptions(
  client: QueryClient,
  scope: HomePostsScope,
  filters: PostListFilters = HOME_POSTS_QUERY,
) {
  const queryKey = postListKey(scope, filters);
  return createInfiniteListOptions<SafePost, Resources>({
    queryKey,
    fetchPage: async ({ cursor, signal }) => {
      const generation = getListSession(client).generation;
      const streamed =
        cursor === null
          ? await consumePostListBootstrap(client, queryKey, signal)
          : undefined;
      const page = streamed ?? (await fetchPostListPage(scope, cursor, signal, filters));
      if (!isListGenerationCurrent(client, generation)) throw new ListScopeChangedError();
      return page;
    },
  });
}

/** All cached post filters for this viewer/presentation can share entity mutations. */
export function createHomePostsActions(client: QueryClient, scope: HomePostsScope) {
  return createPostCacheActions(client, scope);
}

/** Shared lifecycle filters for both post-bearing cache namespaces. */
export function postCacheFilters(
  scope: PostCacheScope,
  options: { feedsOnly?: boolean } = {},
): QueryFilters {
  return {
    queryKey: ['lists'],
    predicate: (query) => {
      if (matchQuery({ queryKey: ['lists', 'market-mixed', scope] }, query)) return true;
      if (!matchQuery({ queryKey: ['lists', 'posts', scope] }, query)) return false;
      if (!options.feedsOnly) return true;
      const filters = query.queryKey[3];
      return (
        !!filters &&
        typeof filters === 'object' &&
        !Array.isArray(filters) &&
        !('postId' in filters) &&
        !('preview' in filters) &&
        !('excludeBlockedUsers' in filters && filters.excludeBlockedUsers === false)
      );
    },
  };
}

/** Viewer-only scope also synchronizes reactions/bookmarks across languages. */
export function createPostCacheActions(
  client: QueryClient,
  scope: PostCacheScope,
  options: { feedsOnly?: boolean } = {},
) {
  const filters = postCacheFilters(scope, options);
  const raw = createListCacheActions<SafePost, Resources>(client, {
    ...filters,
    queryKey: ['lists', 'posts', scope],
  });
  const mixed = createMarketMixedPostActions(client, scope, {
    predicate: filters.predicate,
  });

  async function optimistic<Result>(
    operation: ListOperation<SafePost>,
    request: () => Promise<Result>,
    options?: { reconcile?: (result: Result) => ListOperation<SafePost> },
  ): Promise<Result> {
    // Both namespaces finish cancellation and install their layers before the
    // single request starts. Each still uses the shared list mutation coordinator.
    let ready!: () => void;
    const barrier = new Promise<void>((resolve) => {
      ready = resolve;
    });
    let participants = 0;
    let pending: Promise<Result> | undefined;
    const requestOnce = () => {
      if (++participants === 2) ready();
      return (pending ??= barrier.then(request));
    };
    let confirmed: ListOperation<SafePost> | undefined;
    const reconcile = options?.reconcile && {
      reconcile: (result: Result) => (confirmed ??= options.reconcile!(result)),
    };
    const [result] = await Promise.all([
      raw.optimistic(operation, requestOnce, reconcile),
      mixed.optimistic(operation, requestOnce, reconcile),
    ]);
    return result;
  }
  const apply = (operation: ListOperation<SafePost>) =>
    optimistic(operation, async () => undefined);

  return {
    insert: (post: SafePost, options?: { position?: 'start' | 'end' }) =>
      apply({ type: 'insert', item: post, ...options }),
    update: (
      id: string,
      update: Extract<ListOperation<SafePost>, { type: 'update' }>['update'],
    ) => apply({ type: 'update', id, update }),
    remove: (id: string) => apply({ type: 'remove', id }),
    replace: (id: string, post: SafePost) => apply({ type: 'replace', id, item: post }),
    optimistic,
    getData: () => [...raw.getData(), ...mixed.getData()],
  };
}

export async function refreshCachedPostFiles(
  client: QueryClient,
  scope: HomePostsScope,
  postId: string,
) {
  const generation = getListSession(client).generation;
  const { filesById } = await client.fetchQuery({
    queryKey: ['lists', 'post-files', scope, postId],
    queryFn: ({ signal }) => refreshHomePostFiles(scope, postId, signal),
    staleTime: 30_000,
    gcTime: 30_000,
    retry: false,
  });
  if (!isListGenerationCurrent(client, generation)) return;
  client.setQueriesData<InfiniteListData<SafePost, Resources>>(
    postCacheFilters(scope),
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          resources: {
            ...page.resources,
            filesById: { ...page.resources.filesById, ...filesById },
          },
        })),
      },
  );
}

const reloads = new WeakSet<QueryClient>();
export function forceHomePostsReload(client: QueryClient) {
  reloads.add(client);
}
export function consumeHomePostsReload(client: QueryClient) {
  const force = reloads.has(client);
  reloads.delete(client);
  return force;
}

export const homePostsOptions = (
  client: QueryClient,
  scope: HomePostsScope,
  filters: PostListFilters = homePostsFilter('recommended'),
) => postListOptions(client, scope, filters);
