import type { ReactionKind } from '@prisma/client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { getListSession } from '~/lib/lists/list-session';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { getPostReactionsStore } from './post-reactions-cache';
import { getPostReactionSummary } from './reaction-summary';

export function usePostReactions(post: SafePost, scope: HomePostsScope) {
  const client = useQueryClient();
  const { viewerId, language, theme } = scope;
  const generation = getListSession(client).generation;
  const store = useMemo(() => {
    // Include the session generation even when the same account signs in again.
    void generation;
    return getPostReactionsStore(client, { viewerId, language, theme });
  }, [client, generation, viewerId, language, theme]);
  const initial = useMemo(
    () => getPostReactionSummary(post, scope.viewerId),
    [post, scope.viewerId],
  );
  const serverSnapshot = useMemo(
    () => ({
      summary: initial,
      error: null,
      isRefreshing: false,
    }),
    [initial],
  );
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(post.id, initial, listener),
    [store, post.id, initial],
  );
  const snapshot = useCallback(
    () => store.getSnapshot(post.id, initial),
    [store, post.id, initial],
  );
  const getServerSnapshot = useCallback(() => serverSnapshot, [serverSnapshot]);
  const state = useSyncExternalStore(subscribe, snapshot, getServerSnapshot);
  useLayoutEffect(() => {
    store.receive(post.id, initial);
  }, [store, post.id, initial]);
  const toggle = useCallback(
    (kind: ReactionKind) => store.toggle(post.id, initial, kind),
    [store, post.id, initial],
  );
  const refresh = useCallback(() => {
    void store.refresh(post.id, initial);
  }, [store, post.id, initial]);
  return { ...state, toggle, refresh };
}
