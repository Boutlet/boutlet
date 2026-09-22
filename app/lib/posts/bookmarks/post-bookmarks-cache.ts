import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';

import { updatePostBookmark } from './bookmark-state';
import { requestPostBookmark } from './post-bookmarks.api';
import { PostBookmarksStore } from './post-bookmarks-store';

const stores = new WeakMap<QueryClient, Map<string, PostBookmarksStore>>();

export function getPostBookmarksStore(client: QueryClient, scope: HomePostsScope) {
  let scoped = stores.get(client);
  if (!scoped) {
    scoped = new Map();
    stores.set(client, scoped);
  }
  const generation = getListSession(client).generation;
  const key = JSON.stringify([generation, scope.viewerId]);
  let store = scoped.get(key);
  if (!store) {
    const actions = createListCacheActions<SafePost, HomePostsResources>(client, {
      queryKey: ['lists', 'posts', { viewerId: scope.viewerId }],
    });
    store = new PostBookmarksStore({
      viewerId: scope.viewerId,
      isCurrent: () => {
        const session = getListSession(client);
        return (
          isListGenerationCurrent(client, generation) &&
          (!session.session || session.session.viewerId === scope.viewerId)
        );
      },
      request: (postId, bookmarked, signal) =>
        requestPostBookmark(postId, scope.viewerId, bookmarked, signal),
      optimistic: async (postId, bookmarked, request) => {
        const response = await actions.optimistic(
          {
            type: 'update',
            id: postId,
            update: (post) => updatePostBookmark(post, scope.viewerId!, bookmarked),
          },
          request,
          {
            reconcile: (response) => ({
              type: 'update',
              id: postId,
              update: (post) =>
                updatePostBookmark(post, scope.viewerId!, response.bookmarked),
            }),
          },
        );
        if (isListGenerationCurrent(client, generation)) {
          // A saved post may not exist in cached bookmark pages yet. Refresh their membership/order.
          void client.invalidateQueries({
            queryKey: [
              'lists',
              'posts',
              { viewerId: scope.viewerId },
              { onlyBookmarked: true },
            ],
          });
        }
        return response;
      },
    });
    scoped.set(key, store);
  }
  return store;
}

export function resetPostBookmarks(client: QueryClient) {
  stores.get(client)?.forEach((store) => store.reset());
  stores.delete(client);
}
