import { scrollToInstantNoRaf, scrollToTopInstant } from '~/lib/scroll';
import { useFeedStore } from '~/stores/use-feed-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export type ScrollTarget = 'root' | 'scrollRef';

export const FEED_SCROLL_ADJUST_THRESHOLD = 100;

// 스크롤 조정 보정 값
export const FEED_SCROLL_ADJUST_CALIBRATION = 96;

export type ScrollSnapshot = {
  target: ScrollTarget;
  prevScrollHeight: number;
  prevScrollTop: number;
  anchorPostId?: string;
  anchorTop?: number;
};

export type FeedPendingAdjust = {
  shouldAdjust: boolean;
  snapshots: ScrollSnapshot[];
};

export type CaptureScrollOptions = {
  anchorPostId?: string;
};

export const resolveScrollElement = (target: ScrollTarget): HTMLElement | null => {
  if (target === 'root') {
    return useRootScrollStore.getState().getRootEl();
  }
  return useFeedStore.getState().scrollRef.current;
};

export const resolveScrollElements = (
  targets: ScrollTarget[],
): Partial<Record<ScrollTarget, HTMLElement>> => {
  const result: Partial<Record<ScrollTarget, HTMLElement>> = {};
  for (const target of targets) {
    const el = resolveScrollElement(target);
    if (el) result[target] = el;
  }
  return result;
};

const findPostAnchorElement = (postId: string): HTMLElement | null => {
  return document.querySelector(`[data-post-id="${postId}"]`);
};

export const captureScrollSnapshot = (
  target: ScrollTarget,
  el: HTMLElement,
  options?: CaptureScrollOptions,
): ScrollSnapshot => {
  const snap: ScrollSnapshot = {
    target,
    prevScrollHeight: el.scrollHeight,
    prevScrollTop: el.scrollTop,
  };

  if (target === 'root' && options?.anchorPostId) {
    const anchorEl = findPostAnchorElement(options.anchorPostId);
    if (anchorEl) {
      snap.anchorPostId = options.anchorPostId;
      snap.anchorTop = anchorEl.getBoundingClientRect().top;
    }
  }

  return snap;
};

export const captureScrollSnapshots = (
  targets: ScrollTarget[],
  options?: CaptureScrollOptions,
): ScrollSnapshot[] => {
  const snapshots: ScrollSnapshot[] = [];
  for (const target of targets) {
    const el = resolveScrollElement(target);
    if (!el) continue;
    snapshots.push(captureScrollSnapshot(target, el, options));
  }
  return snapshots;
};

export const applyScrollAdjust = (el: HTMLElement, snap: ScrollSnapshot): void => {
  if (snap.prevScrollTop <= FEED_SCROLL_ADJUST_THRESHOLD) return;

  if (snap.target === 'root' && snap.anchorPostId != null && snap.anchorTop != null) {
    const anchorEl = findPostAnchorElement(snap.anchorPostId);
    if (anchorEl) {
      const diff = anchorEl.getBoundingClientRect().top - snap.anchorTop;
      scrollToInstantNoRaf(
        el,
        snap.prevScrollTop + diff - FEED_SCROLL_ADJUST_CALIBRATION,
      );
      return;
    }
  }

  const newScrollHeight = el.scrollHeight;
  const delta = newScrollHeight - snap.prevScrollHeight;
  scrollToInstantNoRaf(el, snap.prevScrollTop + delta);
};

export const scrollFeedToTop = (el: HTMLElement, onComplete?: () => void): void => {
  const currentScrollTop = el.scrollTop;

  if (!onComplete) {
    if (currentScrollTop > 3000) {
      scrollToTopInstant(el);
      return;
    }
    el.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  let cleared = false;
  const clearOnce = () => {
    if (cleared) return;
    cleared = true;
    onComplete();
  };

  const finishIfAtTop = () => {
    if (el.scrollTop <= 2) clearOnce();
  };

  el.addEventListener('scrollend', finishIfAtTop, { once: true });
  if (currentScrollTop > 3000) {
    scrollToTopInstant(el);
  }
  el.scrollTo({ top: 0, behavior: 'smooth' });
  window.setTimeout(() => {
    el.removeEventListener('scrollend', finishIfAtTop);
    finishIfAtTop();
  }, 600);
};

export const scrollFeedTargetsToTop = (
  targets: ScrollTarget[],
  onComplete?: () => void,
): void => {
  const elements = targets
    .map(resolveScrollElement)
    .filter((el): el is HTMLElement => el != null);
  if (elements.length === 0) return;

  if (!onComplete) {
    elements.forEach((el) => scrollFeedToTop(el));
    return;
  }

  let remaining = elements.length;
  const doneOne = () => {
    remaining -= 1;
    if (remaining <= 0) onComplete();
  };
  elements.forEach((el) => scrollFeedToTop(el, doneOne));
};
