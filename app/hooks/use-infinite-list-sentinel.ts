import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import {
  listPrefetchDistance,
  listPrefetchFailed,
  ListPrefetchGate,
} from '~/lib/lists/list-prefetch';
import {
  isListScrollRestoring,
  subscribeListScrollRestoration,
} from '~/lib/lists/list-restoration-state';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

type LoadBoundary = {
  getLoadBoundaryOffset: () => number | null;
  subscribe?: (listener: () => void) => () => void;
};

/** Errors pause automatic pagination. An explicit retry resumes it after success. */
export function useInfiniteListSentinel({
  enabled,
  loadMore,
  viewportMultiplier,
  scopeKey,
  progressKey,
  loadedPageCount,
  itemCount,
  boundaryRef,
}: {
  enabled: boolean;
  loadMore: () => Promise<unknown>;
  /** Omitted keeps the legacy 400px margin for unrelated lists. */
  viewportMultiplier?: number;
  scopeKey?: string;
  progressKey?: string;
  loadedPageCount?: number;
  itemCount?: number;
  boundaryRef?: RefObject<LoadBoundary | null>;
}): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const root = useRootScrollStore((state) => state.rootEl);
  const gate = useRef(new ListPrefetchGate());
  const scheduleRef = useRef<(() => void) | null>(null);
  const latest = useRef({ enabled, scopeKey, loadMore });
  useLayoutEffect(() => {
    latest.current = { enabled, scopeKey, loadMore };
  }, [enabled, scopeKey, loadMore]);
  useEffect(() => {
    gate.current.update({ scopeKey, progressKey, loadedPageCount, itemCount });
    const element = ref.current;
    if (!root || !element || !enabled) return;
    let active = true;
    let requested = false;
    let frame = 0;
    let intersects = false;
    let margin = -1;
    let observer: IntersectionObserver | undefined;

    const check = () => {
      frame = 0;
      const settings = latest.current;
      if (
        !active ||
        !settings.enabled ||
        settings.scopeKey !== scopeKey ||
        element.isConnected === false ||
        root.isConnected === false ||
        document.visibilityState === 'hidden' ||
        isListScrollRestoring(root) ||
        root.clientHeight <= 0 ||
        (progressKey === undefined && requested)
      )
        return;

      const boundary = boundaryRef?.current?.getLoadBoundaryOffset();
      if (boundaryRef && (boundary === null || boundary === undefined)) return;
      if (boundary !== undefined && boundary !== null) {
        // The shortest lane can already be above the viewport after a fast jump.
        // The footer still bounds the loaded list; a completely hidden/past list
        // must not keep downloading while another tab/section is being read.
        if (
          !element.getClientRects().length ||
          element.getBoundingClientRect().bottom < root.getBoundingClientRect().top ||
          boundary - root.scrollTop - root.clientHeight >
            listPrefetchDistance(root.clientHeight, viewportMultiplier)
        )
          return;
      } else if (!intersects) {
        return;
      }

      const ticket = gate.current.request();
      if (!ticket) return;
      requested = true;
      let pending: Promise<unknown>;
      try {
        pending = settings.loadMore();
      } catch {
        gate.current.settle(ticket, true);
        return;
      }
      void Promise.resolve(pending).then(
        (result) => {
          if (gate.current.settle(ticket, listPrefetchFailed(result)))
            scheduleRef.current?.();
        },
        () => {
          if (gate.current.settle(ticket, true)) scheduleRef.current?.();
        },
      );
    };
    const schedule = () => {
      if (active && !frame) frame = requestAnimationFrame(check);
    };
    scheduleRef.current = schedule;
    const observe = () => {
      const distance = listPrefetchDistance(root.clientHeight, viewportMultiplier);
      if (distance !== margin) {
        margin = distance;
        observer?.disconnect();
        intersects = false;
        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            ([entry]) => {
              intersects = entry.isIntersecting;
              if (intersects) schedule();
            },
            { root, rootMargin: `0px 0px ${distance}px 0px` },
          );
          observer.observe(element);
        }
      }
      schedule();
    };
    const resize =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(observe);
    resize?.observe(root);
    const unsubscribeBoundary = boundaryRef?.current?.subscribe?.(schedule);
    const unsubscribeRestoration = subscribeListScrollRestoration(root, schedule);
    // Virtual geometry is already available: scroll checks never measure cards.
    if (boundaryRef) root.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('resize', observe);
    observe();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      resize?.disconnect();
      unsubscribeBoundary?.();
      unsubscribeRestoration();
      if (boundaryRef) root.removeEventListener('scroll', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('resize', observe);
      if (scheduleRef.current === schedule) scheduleRef.current = null;
    };
  }, [
    root,
    enabled,
    loadMore,
    viewportMultiplier,
    scopeKey,
    progressKey,
    loadedPageCount,
    itemCount,
    boundaryRef,
  ]);
  return ref;
}
