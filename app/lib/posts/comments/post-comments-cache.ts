import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';

import {
  changeCommentReaction,
  CommentSessionChangedError,
  createPostComment,
  deletePostComment,
  fetchCommentsPage,
  flagPostComment,
  updatePostComment,
} from './comments.api';
import type { CommentsPage } from './comments.types';
import { PostCommentsStore } from './post-comments-store';

const stores = new WeakMap<QueryClient, Map<string, PostCommentsStore>>();
const blockedViewers = new WeakMap<QueryClient, Set<string>>();
const MAX_INACTIVE_THREADS = 100;
export const commentsRootKey = (
  scope: Pick<HomePostsScope, 'viewerId'>,
  postId: string,
) => ['comments', scope.viewerId, postId, 'root', null] as const;
export function getPostCommentsStore(
  client: QueryClient,
  scope: HomePostsScope,
  postId: string,
) {
  let scoped = stores.get(client);
  if (!scoped) {
    scoped = new Map();
    stores.set(client, scoped);
  }
  const generation = getListSession(client).generation;
  const key = JSON.stringify([generation, scope.viewerId, postId]);
  const viewerKey = JSON.stringify([generation, scope.viewerId]);
  let store = scoped.get(key);
  if (!store) {
    const isCurrent = () => {
      const session = getListSession(client);
      return (
        !blockedViewers.get(client)?.has(viewerKey) &&
        isListGenerationCurrent(client, generation) &&
        (!session.session || session.session.viewerId === scope.viewerId)
      );
    };
    const actions = createListCacheActions<SafePost, HomePostsResources>(client, {
      queryKey: ['lists', 'posts', { viewerId: scope.viewerId }],
    });
    store = new PostCommentsStore(
      {
        postId,
        viewerId: scope.viewerId,
        isCurrent,
        onSessionChanged: (error) => {
          let blocked = blockedViewers.get(client);
          if (!blocked) {
            blocked = new Set();
            blockedViewers.set(client, blocked);
          }
          blocked.add(viewerKey);
          scoped?.forEach((candidate) => {
            if (candidate.belongsToViewer(scope.viewerId)) candidate.blockSession(error);
          });
          void client.cancelQueries({ queryKey: ['comments', scope.viewerId] });
          client.removeQueries({ queryKey: ['comments', scope.viewerId] });
        },
        read: async (signal, options) => {
          signal.throwIfAborted();
          const queryKey = [
            'comments',
            scope.viewerId,
            postId,
            options.parentCommentId ?? 'root',
            options.cursor ?? null,
          ] as const;
          return client.fetchQuery({
            queryKey,
            staleTime: 0,
            retry: false,
            queryFn: ({ signal: querySignal }) =>
              fetchCommentsPage(
                postId,
                scope.viewerId,
                AbortSignal.any([signal, querySignal]),
                options,
              ),
          });
        },
        create: (input, idempotencyKey, signal) =>
          createPostComment(postId, scope.viewerId, input, idempotencyKey, signal),
        update: (id, content, signal) =>
          updatePostComment(postId, scope.viewerId, id, content, signal),
        remove: (id, signal) => deletePostComment(postId, scope.viewerId, id, signal),
        react: (id, kind, selected, signal) =>
          changeCommentReaction(postId, scope.viewerId, id, kind, selected, signal),
        report: (id, reason, signal) =>
          flagPostComment(postId, scope.viewerId, id, reason, signal),
        withCount: (delta, request, reconcile) =>
          actions.optimistic(
            {
              type: 'update',
              id: postId,
              update: (post) => ({
                ...post,
                commentCount: Math.max(0, post.commentCount + delta),
              }),
            },
            request,
            reconcile
              ? {
                  reconcile: (result) => ({
                    type: 'update',
                    id: postId,
                    update: (post) => ({
                      ...post,
                      commentCount: (() => {
                        const count = reconcile(result);
                        return typeof count === 'number'
                          ? Math.max(0, post.commentCount + count)
                          : count.absolute;
                      })(),
                    }),
                  }),
                }
              : undefined,
          ),
      },
      client.getQueryData<CommentsPage>(commentsRootKey(scope, postId)),
    );
    if (blockedViewers.get(client)?.has(viewerKey))
      store.blockSession(new CommentSessionChangedError());
  }
  // Refresh insertion order for bounded LRU retention. Never evict active drafts or requests.
  scoped.delete(key);
  scoped.set(key, store);
  for (const [candidateKey, candidate] of scoped) {
    if (scoped.size <= MAX_INACTIVE_THREADS) break;
    if (candidateKey !== key && candidate.canEvict()) scoped.delete(candidateKey);
  }
  return store;
}
export function seedPostComments(
  client: QueryClient,
  options: {
    postId: string;
    scope: HomePostsScope;
    initialPage: CommentsPage;
    generation?: number;
  },
) {
  const { postId, scope, initialPage, generation } = options;
  const session = getListSession(client);
  if (
    !isListGenerationCurrent(client, generation) ||
    (session.session && session.session.viewerId !== scope.viewerId)
  )
    return;
  const store = getPostCommentsStore(client, scope, postId);
  if (!store.acceptsData()) return;
  const key = commentsRootKey(scope, postId);
  if (client.getQueryData(key) === undefined) client.setQueryData(key, initialPage);
  store.seed(initialPage);
}
export function resetPostComments(client: QueryClient) {
  stores.get(client)?.forEach((store) => store.reset());
  stores.delete(client);
  blockedViewers.delete(client);
  void client.cancelQueries({ queryKey: ['comments'] });
  client.removeQueries({ queryKey: ['comments'] });
}
