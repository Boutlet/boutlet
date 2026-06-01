import { scrollToInstant, scrollToTopInstant } from '~/lib/scroll';
import { useFeedStore } from '~/stores/use-feed-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export type ScrollTarget = 'root' | 'scrollRef';

export type ScrollSnapshot = {
  target: ScrollTarget;
  prevScrollHeight: number;
  prevScrollTop: number;
};

export type FeedPendingAdjust = {
  shouldAdjust: boolean;
  snapshots: ScrollSnapshot[];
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

export const captureScrollSnapshot = (
  target: ScrollTarget,
  el: HTMLElement,
): ScrollSnapshot => ({
  target,
  prevScrollHeight: el.scrollHeight,
  prevScrollTop: el.scrollTop,
});

export const captureScrollSnapshots = (targets: ScrollTarget[]): ScrollSnapshot[] => {
  const snapshots: ScrollSnapshot[] = [];
  for (const target of targets) {
    const el = resolveScrollElement(target);
    if (!el) continue;
    snapshots.push(captureScrollSnapshot(target, el));
  }
  return snapshots;
};

export const applyScrollAdjust = (el: HTMLElement, snap: ScrollSnapshot): void => {
  const newScrollHeight = el.scrollHeight;
  const delta = newScrollHeight - snap.prevScrollHeight;
  scrollToInstant(el, snap.prevScrollTop + delta);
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
