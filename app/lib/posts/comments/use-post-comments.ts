import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import { getListSession } from '~/lib/lists/list-session';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import type { CommentAuthor, CommentsPage, CommentsSnapshot } from './comments.types';
import { getPostCommentsStore, seedPostComments } from './post-comments-cache';

export function usePostComments({
  postId,
  scope,
  viewer = null,
  initialPage,
}: {
  postId: string;
  scope: HomePostsScope;
  viewer?: CommentAuthor | null;
  initialPage?: CommentsPage;
}) {
  const client = useQueryClient();
  const { viewerId, language, theme } = scope;
  const generation = getListSession(client).generation;
  const store = useMemo(() => {
    void generation;
    return getPostCommentsStore(client, { viewerId, language, theme }, postId);
  }, [client, generation, viewerId, language, theme, postId]);
  const serverSnapshot = useMemo<CommentsSnapshot>(
    () => ({
      comments: initialPage?.items ?? [],
      status: initialPage ? 'success' : 'idle',
      error: null,
      mutationError: null,
      hasMore: Boolean(initialPage?.cursor),
      loadingMore: false,
      repliesByParent: Object.fromEntries(
        (initialPage?.items ?? []).map((comment) => [
          comment.id,
          {
            items: comment.replies,
            status: 'idle',
            error: null,
            hasMore: comment.replyCount > comment.replies.length,
            loadingMore: false,
            loaded: false,
          },
        ]),
      ),
      draft: '',
      mode: { type: 'create' },
    }),
    [initialPage],
  );
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => serverSnapshot,
  );
  useLayoutEffect(() => {
    store.receiveViewer(viewer);
  }, [store, viewer]);
  useLayoutEffect(() => {
    if (initialPage)
      seedPostComments(client, {
        postId,
        scope: { viewerId, language, theme },
        initialPage,
        generation,
      });
  }, [client, store, postId, viewerId, language, theme, initialPage, generation]);
  useEffect(() => {
    void store.ensureLoaded();
  }, [store]);
  return {
    ...snapshot,
    loadMore: store.loadMore,
    loadReplies: store.loadReplies,
    create: store.create,
    update: store.update,
    remove: store.remove,
    toggleReaction: store.toggleReaction,
    report: store.report,
    refresh: store.refresh,
    retryCreate: store.retryCreate,
    discardFailedCreate: store.discardFailedCreate,
    setDraft: store.setDraft,
    setMode: store.setMode,
    clearMutationError: store.clearMutationError,
  };
}
export type PostCommentsController = ReturnType<typeof usePostComments>;
