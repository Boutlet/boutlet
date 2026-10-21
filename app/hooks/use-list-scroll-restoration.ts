import { hashKey, type QueryKey } from '@tanstack/react-query';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import {
  claimListScrollRestoration,
  releaseListScrollRestoration,
  setListScrollRestoring,
} from '~/lib/lists/list-restoration-state';
import {
  captureListScrollSnapshot,
  createListScrollKey,
  getListScrollTarget,
  type ListItemGeometry,
  type ListScrollSnapshot,
  listScrollSnapshots,
} from '~/lib/lists/list-scroll-snapshot';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

const RESTORE_WINDOW_MS = 2000;
const scrollOwners = new WeakMap<HTMLElement, object>();

function scrollInstantly(element: HTMLElement, top: number) {
  const previousBehavior = element.style.scrollBehavior;
  element.style.scrollBehavior = 'auto';
  element.scrollTop = top;
  element.style.scrollBehavior = previousBehavior;
}

export type ListVirtualScrollAdapter = {
  /** Item start measured from the scroll element's content origin. */
  getItemOffset: (id: string) => number | null;
  /** Notify after virtual positions change without a container resize. */
  subscribe?: (listener: () => void) => () => void;
  /** Suspend competing anchor corrections while this hook restores a route. */
  setScrollRestorationActive?: (active: boolean) => void;
};

type ListScrollOptions = {
  queryKey: QueryKey;
  scopeKey: string;
  ready: boolean;
  itemCount: number;
  /** Ordered item identity; retain the visible anchor on same-count refreshes. */
  dataRevision?: string;
  /** Keep view geometry separate while sharing the same list data cache. */
  viewKey?: string;
  virtualizerRef?: RefObject<ListVirtualScrollAdapter | null>;
  /** A list-return link can restore its originating history entry on PUSH. */
  restoreEntryKey?: string;
  /** Detail controls may change search parameters without leaving the page. */
  preserveScrollOnSearchChange?: boolean;
};

/** Attach listRef to the list and data-list-item-id to each stable item wrapper. */
export function useListScrollRestoration<T extends HTMLElement = HTMLDivElement>({
  queryKey,
  scopeKey,
  ready,
  itemCount,
  dataRevision,
  viewKey,
  virtualizerRef,
  restoreEntryKey,
  preserveScrollOnSearchChange = false,
}: ListScrollOptions) {
  const listRef = useRef<T>(null);
  const controllerRef = useRef<{
    refresh: (ready: boolean, count: number, dataRevision?: string) => void;
  }>(null);
  const previousScopeRef = useRef<string>(null);
  const previousEntryRef = useRef<{
    entryKey: string;
    snapshotKey: string;
    pathname: string;
    search: string;
  }>(null);
  const rootEl = useRootScrollStore((state) => state.rootEl);
  const { key: entryKey, pathname, search } = useLocation();
  const navigationType = useNavigationType();
  const queryHash = hashKey(queryKey);
  const snapshotKey = createListScrollKey(scopeKey, entryKey, queryHash, viewKey);
  const restoreKey = restoreEntryKey
    ? createListScrollKey(scopeKey, restoreEntryKey, queryHash, viewKey)
    : undefined;

  useLayoutEffect(() => {
    if (!rootEl) return;
    if (previousScopeRef.current && previousScopeRef.current !== scopeKey) {
      listScrollSnapshots.clearScope(previousScopeRef.current);
    }
    const preserveScroll =
      preserveScrollOnSearchChange &&
      navigationType !== 'POP' &&
      previousScopeRef.current === scopeKey &&
      previousEntryRef.current?.entryKey !== entryKey &&
      previousEntryRef.current?.pathname === pathname &&
      previousEntryRef.current.search !== search;
    previousScopeRef.current = scopeKey;

    const sameEntryChanged =
      previousEntryRef.current?.entryKey === entryKey &&
      previousEntryRef.current.snapshotKey !== snapshotKey;
    previousEntryRef.current = { entryKey, snapshotKey, pathname, search };

    const owner = {};
    scrollOwners.set(rootEl, owner);
    const saved = listScrollSnapshots.get(
      navigationType !== 'POP' && restoreKey ? restoreKey : snapshotKey,
    );
    const shouldRestore =
      (navigationType === 'POP' || Boolean(restoreKey)) && !sameEntryChanged && saved;
    let restorationPending = Boolean(shouldRestore);
    // A short fallback/SSR list is not its final geometry. Pause every feed in
    // this scrollport as soon as a saved return is intended, before ready=true.
    claimListScrollRestoration(rootEl, owner, restorationPending);
    let lastSnapshot = saved;
    let initialized = false;
    let interacted = false;
    let previousCount = 0;
    let previousDataRevision: string | undefined;
    let restoreTarget: ListScrollSnapshot | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let subscribedVirtualizer: ListVirtualScrollAdapter | null = null;
    let unsubscribeVirtualizer: (() => void) | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let animationFrame = 0;
    let measuredGeometry:
      | {
          scrollTop: number;
          viewportTop: number;
          viewportHeight: number;
          items: ListItemGeometry[];
        }
      | undefined;

    const ownsScroll = () => scrollOwners.get(rootEl) === owner;
    const viewportTop = () => rootEl.getBoundingClientRect().top + rootEl.clientTop;
    const items = () =>
      Array.from(
        listRef.current?.querySelectorAll<HTMLElement>('[data-list-item-id]') ?? [],
      );

    const canRemember = () =>
      ownsScroll() && initialized && !restoreTarget && listRef.current?.isConnected;
    const cancelFrame = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };
    const saveSnapshot = (snapshot: ListScrollSnapshot) => {
      lastSnapshot = snapshot;
      listScrollSnapshots.set(snapshotKey, scopeKey, snapshot);
    };
    const remember = () => {
      if (!canRemember()) return;
      cancelFrame();
      measuredGeometry = {
        scrollTop: rootEl.scrollTop,
        viewportTop: viewportTop(),
        viewportHeight: rootEl.clientHeight,
        items: items().map((item) => {
          const rect = item.getBoundingClientRect();
          return { id: item.dataset.listItemId!, top: rect.top, bottom: rect.bottom };
        }),
      };
      saveSnapshot(captureListScrollSnapshot(measuredGeometry));
    };

    const align = (snapshot: ListScrollSnapshot) => {
      if (!ownsScroll() || !listRef.current?.isConnected) return;
      const anchor = snapshot.anchorId
        ? items().find((item) => item.dataset.listItemId === snapshot.anchorId)
        : undefined;
      const target = getListScrollTarget(snapshot, {
        scrollTop: rootEl.scrollTop,
        viewportTop: viewportTop(),
        scrollHeight: rootEl.scrollHeight,
        viewportHeight: rootEl.clientHeight,
        anchorTop: anchor?.getBoundingClientRect().top,
        anchorScrollOffset: snapshot.anchorId
          ? (virtualizerRef?.current?.getItemOffset(snapshot.anchorId) ?? undefined)
          : undefined,
      });
      if (Math.abs(rootEl.scrollTop - target) > 1) scrollInstantly(rootEl, target);
    };

    const stopRestoring = (keepPending = false) => {
      subscribedVirtualizer?.setScrollRestorationActive?.(false);
      if (!keepPending) {
        restorationPending = false;
        setListScrollRestoring(rootEl, owner, false);
      }
      restoreTarget = undefined;
      resizeObserver?.disconnect();
      resizeObserver = undefined;
      clearTimeout(timeoutId);
      cancelFrame();
    };

    const onGeometryChange = () => {
      if (animationFrame || !ownsScroll()) return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = 0;
        if (restoreTarget) align(restoreTarget);
        else remember();
      });
    };

    const onScroll = () => {
      if (!canRemember()) return;
      if (measuredGeometry) {
        // Keep immediate navigation safe without reading layout for every scroll.
        // Moving the cached viewport gives the same anchor/offset as moving all
        // cached item rects by the scroll delta. The frame refreshes virtual items.
        saveSnapshot(
          captureListScrollSnapshot({
            ...measuredGeometry,
            scrollTop: rootEl.scrollTop,
            viewportTop:
              measuredGeometry.viewportTop +
              rootEl.scrollTop -
              measuredGeometry.scrollTop,
          }),
        );
      }
      onGeometryChange();
    };

    const subscribeToVirtualizer = () => {
      const adapter = virtualizerRef?.current ?? null;
      if (adapter === subscribedVirtualizer) return;
      unsubscribeVirtualizer?.();
      subscribedVirtualizer?.setScrollRestorationActive?.(false);
      subscribedVirtualizer = adapter;
      adapter?.setScrollRestorationActive?.(Boolean(restoreTarget));
      // A scroll event can precede the newly visible virtual range's commit.
      // Capture after that commit, while allowing parent layout effects to
      // retain the previous anchor first when items were inserted above it.
      unsubscribeVirtualizer = adapter?.subscribe?.(onGeometryChange);
    };

    const startRestoring = (snapshot: ListScrollSnapshot) => {
      // Replacing pending work must not briefly unblock early page loading.
      stopRestoring(true);
      restorationPending = true;
      setListScrollRestoring(rootEl, owner, true);
      restoreTarget = snapshot;
      subscribedVirtualizer?.setScrollRestorationActive?.(true);
      // A return link creates a new history entry. It must already have a snapshot
      // if the user traverses history again before the resize-settling window ends.
      listScrollSnapshots.set(snapshotKey, scopeKey, {
        ...snapshot,
        savedAt: Date.now(),
      });
      align(snapshot);
      if (typeof ResizeObserver !== 'undefined' && listRef.current) {
        resizeObserver = new ResizeObserver(onGeometryChange);
        resizeObserver.observe(listRef.current);
        resizeObserver.observe(rootEl);
      }
      onGeometryChange();
      timeoutId = setTimeout(() => {
        stopRestoring();
        remember();
      }, RESTORE_WINDOW_MS);
    };

    const onUserInput = () => {
      interacted = true;
      if (restorationPending) {
        stopRestoring();
        remember();
      }
    };
    const inputEvents = ['wheel', 'touchstart', 'pointerdown'] as const;
    for (const name of inputEvents) {
      rootEl.addEventListener(name, onUserInput, { passive: true, capture: true });
    }
    document.addEventListener('keydown', onUserInput, true);
    rootEl.addEventListener('scroll', onScroll, { passive: true });

    // The old page can already be gone by cleanup. Save during scroll, never read its
    // replacement's geometry from cleanup and overwrite this history entry.
    controllerRef.current = {
      refresh(isReady, count, revision) {
        subscribeToVirtualizer();
        if (!isReady || !listRef.current?.isConnected || !ownsScroll()) return;
        if (!initialized) {
          initialized = true;
          if (shouldRestore && !interacted) {
            startRestoring(shouldRestore);
          } else {
            if (!interacted && !preserveScroll) scrollInstantly(rootEl, 0);
            remember();
          }
        } else if (restoreTarget) {
          align(restoreTarget);
        } else if (
          (count !== previousCount || revision !== previousDataRevision) &&
          lastSnapshot &&
          rootEl.scrollTop > 0
        ) {
          // Insertions, removals and reorders retain the current visible item.
          align(lastSnapshot);
          remember();
        }
        previousCount = count;
        previousDataRevision = revision;
      },
    };

    if (
      !shouldRestore &&
      !preserveScroll &&
      (navigationType !== 'POP' || sameEntryChanged)
    )
      scrollInstantly(rootEl, 0);

    return () => {
      unsubscribeVirtualizer?.();
      stopRestoring();
      releaseListScrollRestoration(rootEl, owner);
      for (const name of inputEvents) rootEl.removeEventListener(name, onUserInput, true);
      document.removeEventListener('keydown', onUserInput, true);
      rootEl.removeEventListener('scroll', onScroll);
      if (ownsScroll()) {
        scrollOwners.delete(rootEl);
        controllerRef.current = null;
      }
    };
  }, [
    entryKey,
    navigationType,
    pathname,
    preserveScrollOnSearchChange,
    restoreKey,
    rootEl,
    scopeKey,
    search,
    snapshotKey,
    virtualizerRef,
  ]);

  useLayoutEffect(() => {
    controllerRef.current?.refresh(ready, itemCount, dataRevision);
  }, [dataRevision, itemCount, navigationType, ready, rootEl, scopeKey, snapshotKey]);

  return listRef;
}
