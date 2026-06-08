import { useEffect } from 'react';

import {
  applyScrollAdjust,
  FEED_SCROLL_ADJUST_THRESHOLD,
  resolveScrollElement,
  type ScrollTarget,
} from '~/lib/feed-scroll';
import { useFeedStore } from '~/stores/use-feed-store';

export function useFeedPendingScrollAdjust(
  postsDep: unknown,
  scrollTargets: ScrollTarget[],
) {
  const setPendingAdjust = useFeedStore((s) => s.setPendingAdjust);

  useEffect(() => {
    const snap = useFeedStore.getState().pendingAdjust;
    if (!snap?.shouldAdjust || snap.snapshots.length === 0) return;

    const targetSet = new Set(scrollTargets);
    const relevant = snap.snapshots.filter((snapshot) => targetSet.has(snapshot.target));
    if (relevant.length === 0) return;

    requestAnimationFrame(() => {
      const remaining = snap.snapshots.filter(
        (snapshot) => !targetSet.has(snapshot.target),
      );
      setPendingAdjust(
        remaining.length > 0 ? { shouldAdjust: true, snapshots: remaining } : null,
      );

      for (const snapshot of relevant) {
        const el = resolveScrollElement(snapshot.target);
        if (!el) continue;
        applyScrollAdjust(el, snapshot);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postsDep, scrollTargets]);
}

export function useFeedNewPostsScrollClear({
  scrollTargets,
  clear,
}: {
  scrollTargets: ScrollTarget[];
  clear: () => void;
}) {
  useEffect(() => {
    const elements = scrollTargets
      .map(resolveScrollElement)
      .filter((el): el is HTMLElement => el != null);
    if (elements.length === 0) return;

    const onScroll = () => {
      if (elements.some((el) => el.scrollTop <= FEED_SCROLL_ADJUST_THRESHOLD)) {
        clear();
      }
    };

    elements.forEach((el) => el.addEventListener('scroll', onScroll, { passive: true }));
    return () => {
      elements.forEach((el) => el.removeEventListener('scroll', onScroll));
    };
  }, [scrollTargets, clear]);
}
