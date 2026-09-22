import { isMeaningfullyVisible } from '~/lib/posts/views/exposure-observer';

import { ReadDwell } from './read-policy';

/** Clip to scroll containers and test occlusion, including dialogs covering the feed. */
export function isPostBodyVisible(element: HTMLElement): boolean {
  const document = element.ownerDocument;
  const window = document.defaultView;
  if (
    !window ||
    !element.isConnected ||
    element.closest('[inert], [aria-hidden="true"], [hidden]')
  )
    return false;
  const box = element.getBoundingClientRect();
  let top = 0,
    left = 0,
    right = window.innerWidth,
    bottom = window.innerHeight;
  let referenceWidth = window.innerWidth,
    referenceHeight = window.innerHeight;
  const bounds = () => ({
    top,
    left,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  });
  if (!isMeaningfullyVisible(box, bounds())) return false;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number(style.opacity) === 0
    )
      return false;
    if (node === element) continue;
    const clipX = /auto|scroll|hidden|clip/.test(style.overflowX);
    const clipY = /auto|scroll|hidden|clip/.test(style.overflowY);
    if (!clipX && !clipY) continue;
    const clip = node.getBoundingClientRect();
    if (clipX) {
      referenceWidth = Math.min(referenceWidth, node.clientWidth);
      left = Math.max(left, clip.left + node.clientLeft);
      right = Math.min(right, clip.left + node.clientLeft + node.clientWidth);
    }
    if (clipY) {
      referenceHeight = Math.min(referenceHeight, node.clientHeight);
      top = Math.max(top, clip.top + node.clientTop);
      bottom = Math.min(bottom, clip.top + node.clientTop + node.clientHeight);
    }
  }
  const visibleWidth = Math.max(0, Math.min(right, box.right) - Math.max(left, box.left));
  const visibleHeight = Math.max(
    0,
    Math.min(bottom, box.bottom) - Math.max(top, box.top),
  );
  if (
    referenceWidth <= 0 ||
    referenceHeight <= 0 ||
    visibleWidth < Math.min(box.width, referenceWidth) * 0.5 ||
    visibleHeight < Math.min(box.height, referenceHeight) * 0.5
  )
    return false;
  left = Math.max(left, box.left);
  right = Math.min(right, box.right);
  top = Math.max(top, box.top);
  bottom = Math.min(bottom, box.bottom);
  let uncovered = 0;
  for (const x of [0.25, 0.5, 0.75])
    for (const y of [0.25, 0.5, 0.75]) {
      const hit = document.elementFromPoint(
        left + (right - left) * x,
        top + (bottom - top) * y,
      );
      if (
        hit &&
        element.contains(hit) &&
        !hit.closest(
          '[data-slot="lazy-image"]:not([data-status="loaded"]), [aria-busy="true"], [data-slot="skeleton"]',
        )
      )
        uncovered++;
    }
  return uncovered >= 5;
}

type ReadTarget = { element: HTMLElement; dwell: ReadDwell; qualify: () => void };
const observers = new WeakMap<Document, ReturnType<typeof createReadObserver>>();
function createReadObserver(document: Document) {
  const targets = new Set<ReadTarget>();
  let timer: ReturnType<typeof setInterval> | undefined;
  const check = () => {
    const active = document.visibilityState === 'visible' && document.hasFocus();
    const now = performance.now();
    for (const target of targets) {
      if (target.dwell.update(active && isPostBodyVisible(target.element), now)) {
        targets.delete(target);
        target.qualify();
      }
    }
    if (!targets.size) stop();
  };
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    document.removeEventListener('visibilitychange', check);
    document.defaultView?.removeEventListener('blur', check);
    document.defaultView?.removeEventListener('focus', check);
  };
  return {
    observe(element: HTMLElement, minimumMs: number, qualify: () => void) {
      const target = { element, dwell: new ReadDwell(minimumMs), qualify };
      targets.add(target);
      if (timer === undefined) {
        // One timer for all mounted bodies; never a timer per virtual feed row.
        timer = setInterval(check, 250);
        document.addEventListener('visibilitychange', check);
        document.defaultView?.addEventListener('blur', check);
        document.defaultView?.addEventListener('focus', check);
      }
      check();
      return () => {
        targets.delete(target);
        if (!targets.size) stop();
      };
    },
  };
}
export function observePostRead(
  element: HTMLElement,
  minimumMs: number,
  qualify: () => void,
) {
  const document = element.ownerDocument;
  let observer = observers.get(document);
  if (!observer) {
    observer = createReadObserver(document);
    observers.set(document, observer);
  }
  return observer.observe(element, minimumMs, qualify);
}
