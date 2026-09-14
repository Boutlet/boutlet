import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';

import { requestPostReactions } from './post-reactions.api';
import { PostReactionsStore } from './post-reactions-store';
import { applyReactionSelection, getPostReactionSummary } from './reaction-summary';

const stores = new WeakMap<QueryClient, Map<string, PostReactionsStore>>();

export function getPostReactionsStore(client: QueryClient, scope: HomePostsScope) {
  let scoped = stores.get(client);
  if (!scoped) {
    scoped = new Map();
    stores.set(client, scoped);
  }
  const generation = getListSession(client).generation;
  const key = JSON.stringify([generation, scope.viewerId]);
  let store = scoped.get(key);
  if (!store) {
    // Reactions belong to the viewer, regardless of the list's theme/language.
    const actions = createListCacheActions<SafePost, HomePostsResources>(client, {
      queryKey: ['lists', 'posts', { viewerId: scope.viewerId }],
    });
    store = new PostReactionsStore({
      viewerId: scope.viewerId,
      isCurrent: () => {
        const session = getListSession(client);
        return (
          isListGenerationCurrent(client, generation) &&
          (!session.session || session.session.viewerId === scope.viewerId)
        );
      },
      request: (postId, signal, change) =>
        requestPostReactions(postId, scope.viewerId, signal, change),
      optimistic: (postId, change, request) =>
        actions.optimistic(
          {
            type: 'update',
            id: postId,
            update: (post) => {
              const summary = applyReactionSelection(
                getPostReactionSummary(post, scope.viewerId),
                change.kind,
                change.selected,
              );
              return { ...post, reactionSummary: summary, reactionCount: summary.total };
            },
          },
          request,
          {
            reconcile: ({ summary }) => ({
              type: 'update',
              id: postId,
              update: { reactionSummary: summary, reactionCount: summary.total },
            }),
          },
        ),
      write: (postId, summary) =>
        actions.update(postId, {
          reactionSummary: summary,
          reactionCount: summary.total,
        }),
    });
    scoped.set(key, store);
  }
  return store;
}

export function resetPostReactions(client: QueryClient) {
  stores.get(client)?.forEach((store) => store.reset());
  stores.delete(client);
}
