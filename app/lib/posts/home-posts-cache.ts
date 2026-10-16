import { type QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';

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
  return createListCacheActions<SafePost, Resources>(client, {
    queryKey: ['lists', 'posts', scope],
  });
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
    { queryKey: ['lists', 'posts', scope] },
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
