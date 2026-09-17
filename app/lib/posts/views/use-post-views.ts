import { useQueryClient } from '@tanstack/react-query';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { createExposureObserver } from './exposure-observer';
import { getPostViewStore, type PostViewStore } from './post-view-store';

export type RegisterPostExposure = (
  element: HTMLElement,
  onVisible: () => void,
) => () => void;

export function usePostViews(root: HTMLElement | null, clipElement?: HTMLElement | null) {
  const client = useQueryClient();
  const store = useMemo(() => getPostViewStore(client), [client]);
  const targets = useRef(new Map<HTMLElement, () => void>());
  const observer = useRef<ReturnType<typeof createExposureObserver> | null>(null);
  const registerExposure: RegisterPostExposure = useCallback((element, onVisible) => {
    targets.current.set(element, onVisible);
    observer.current?.observe(element, onVisible);
    return () => {
      targets.current.delete(element);
      observer.current?.unobserve(element);
    };
  }, []);

  useLayoutEffect(() => {
    if (!root) return;
    const next = createExposureObserver(root, clipElement);
    observer.current = next;
    for (const [element, onVisible] of targets.current) next.observe(element, onVisible);
    const flush = () => {
      void store.flush(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      next.disconnect();
      observer.current = null;
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      // Route changes do not discard qualified events or the document's projection.
      void store.flush();
    };
  }, [root, clipElement, store]);
  return { viewStore: store, registerExposure };
}

export function usePostViewCount(
  store: PostViewStore | undefined,
  postId: string,
  count: number,
) {
  const serverCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const subscribe = useCallback(
    (listener: () => void) => store?.subscribe(postId, listener) ?? (() => {}),
    [store, postId],
  );
  const snapshot = useCallback(
    () => store?.getCount(postId, serverCount) ?? serverCount,
    [store, postId, serverCount],
  );
  const serverSnapshot = useCallback(() => serverCount, [serverCount]);
  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  useLayoutEffect(() => {
    store?.receive(postId, serverCount);
  }, [store, postId, serverCount]);
  return value;
}
