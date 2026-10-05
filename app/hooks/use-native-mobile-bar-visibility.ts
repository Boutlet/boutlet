import { useEffect, useRef } from 'react';

import {
  activeNativeMobileBarOverlayCount,
  subscribeNativeMobileBarOverlays,
} from '~/lib/native/mobile-bar-overlay';
import {
  initialMobileBarScrollState,
  nextMobileBarScrollState,
} from '~/lib/native/mobile-bar-scroll';
import {
  hasNativeMobileBarBridge,
  isPostDetailPathname,
  postMobileBarVisibility,
  REQUEST_MOBILE_BAR_EVENT,
} from '~/lib/native/mobile-navigation';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

const USER_SCROLL_IDLE_MS = 250;
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
]);

function usesMainScroller(target: EventTarget | null, root: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  let element: Element | null = target;
  while (element && element !== root) {
    if (
      element.scrollHeight > element.clientHeight + 1 &&
      /auto|scroll/.test(getComputedStyle(element).overflowY)
    )
      return false;
    element = element.parentElement;
  }
  return element === root;
}

/** Only the shared WebView's #root scroll container can hide the native bar. */
export function useNativeMobileBarVisibility(locationKey: string, pathname: string) {
  const root = useRootScrollStore((state) => state.rootEl);
  const lastReported = useRef<boolean | null>(null);
  const hiddenForPostDetail = isPostDetailPathname(pathname);

  useEffect(() => {
    if (!hasNativeMobileBarBridge()) return;
    let visible = !hiddenForPostDetail;
    const publish = (force = false) => {
      if (!force && lastReported.current === visible) return;
      lastReported.current = visible;
      postMobileBarVisibility(visible);
    };
    publish();
    const onRequest = () => publish(true);
    window.addEventListener(REQUEST_MOBILE_BAR_EVENT, onRequest);
    // Detail pages have no scroll override: even top/upward scroll and a
    // ready replay must keep the native navigation hidden.
    if (!root || hiddenForPostDetail)
      return () => window.removeEventListener(REQUEST_MOBILE_BAR_EVENT, onRequest);

    const measure = () => ({
      scrollTop: root.scrollTop,
      scrollHeight: root.scrollHeight,
      clientHeight: root.clientHeight,
    });
    let state = initialMobileBarScrollState(measure());
    let frame = 0;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let userScrolling = false;
    let touchActive = false;
    let scrollScheduled = false;
    let geometryChanged = false;
    let overlayLocked = activeNativeMobileBarOverlayCount() > 0;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      if (!touchActive)
        idleTimer = setTimeout(() => {
          userScrolling = false;
        }, USER_SCROLL_IDLE_MS);
    };
    const update = () => {
      frame = 0;
      state = nextMobileBarScrollState(state, measure(), {
        userScroll: userScrolling && scrollScheduled,
        geometryChanged,
      });
      scrollScheduled = false;
      geometryChanged = false;
      visible = state.visible;
      publish();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onScroll = (event: Event) => {
      if (overlayLocked || event.target !== root) return;
      scrollScheduled = true;
      if (userScrolling) resetIdle();
      schedule();
    };
    const onGeometry = () => {
      if (overlayLocked) return;
      geometryChanged = true;
      schedule();
    };
    const onIntent = (event: Event) => {
      if (overlayLocked) return;
      if (!usesMainScroller(event.target, root)) return;
      if (event instanceof KeyboardEvent) {
        if (!SCROLL_KEYS.has(event.key)) return;
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest('input, textarea, select, [contenteditable="true"]')
        )
          return;
      }
      // Ignore a programmatic/restored jump that happened before this gesture.
      if (!userScrolling)
        state = nextMobileBarScrollState(state, measure(), { userScroll: false });
      userScrolling = true;
      resetIdle();
    };
    const onTouchStart = (event: Event) => {
      if (overlayLocked) return;
      if (!usesMainScroller(event.target, root)) return;
      // A tap can navigate/restore a list without any scrolling. Only a move
      // enables direction tracking; start a fresh gesture from the actual root.
      userScrolling = false;
      touchActive = true;
      clearTimeout(idleTimer);
      state = nextMobileBarScrollState(state, measure(), { userScroll: false });
    };
    const onTouchEnd = () => {
      if (overlayLocked) return;
      touchActive = false;
      resetIdle();
    };
    const stopOverlaySubscription = subscribeNativeMobileBarOverlays(() => {
      const nextLocked = activeNativeMobileBarOverlayCount() > 0;
      if (nextLocked === overlayLocked) return;
      overlayLocked = nextLocked;
      userScrolling = false;
      touchActive = false;
      clearTimeout(idleTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      scrollScheduled = false;
      geometryChanged = false;
      // Scroll locking, keyboard/focus and closing can move the underlying root.
      // Keep its prior visibility and rebase without adding any scroll intent.
      state = nextMobileBarScrollState(state, measure(), { userScroll: false });
    });
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onGeometry);
    observer?.observe(root);
    for (const child of root.children) observer?.observe(child);
    root.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('wheel', onIntent, { passive: true });
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchmove', onIntent, { passive: true });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    root.addEventListener('touchcancel', onTouchEnd, { passive: true });
    root.addEventListener('keydown', onIntent);
    window.addEventListener('resize', onGeometry);
    return () => {
      stopOverlaySubscription();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      root.removeEventListener('scroll', onScroll);
      root.removeEventListener('wheel', onIntent);
      root.removeEventListener('touchstart', onTouchStart);
      root.removeEventListener('touchmove', onIntent);
      root.removeEventListener('touchend', onTouchEnd);
      root.removeEventListener('touchcancel', onTouchEnd);
      root.removeEventListener('keydown', onIntent);
      window.removeEventListener('resize', onGeometry);
      window.removeEventListener(REQUEST_MOBILE_BAR_EVENT, onRequest);
    };
  }, [root, locationKey, hiddenForPostDetail]);
}
