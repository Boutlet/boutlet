import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { getListSession } from '~/lib/lists/list-session';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { getPostBookmarkState } from './bookmark-state';
import { getPostBookmarksStore } from './post-bookmarks-cache';

export function usePostBookmark(post: SafePost, scope: HomePostsScope) {
  const client = useQueryClient();
  const { viewerId, language } = scope;
  const generation = getListSession(client).generation;
  const store = useMemo(() => {
    void generation;
    return getPostBookmarksStore(client, { viewerId, language });
  }, [client, generation, viewerId, language]);
  const initial = useMemo(() => getPostBookmarkState(post, viewerId), [post, viewerId]);
  const serverSnapshot = useMemo(() => ({ ...initial, error: null }), [initial]);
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
    () => store.toggle(post.id, initial),
    [store, post.id, initial],
  );
  return { ...state, toggle };
}
