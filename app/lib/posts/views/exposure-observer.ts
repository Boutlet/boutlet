type Rect = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};

/** Large cards qualify against the viewport, not an unreachable half-card ratio. */
export function isMeaningfullyVisible(card: Rect, viewport: Rect) {
  if (card.width <= 0 || card.height <= 0 || viewport.width <= 0 || viewport.height <= 0)
    return false;
  const width = Math.max(
    0,
    Math.min(card.right, viewport.right) - Math.max(card.left, viewport.left),
  );
  const height = Math.max(
    0,
    Math.min(card.bottom, viewport.bottom) - Math.max(card.top, viewport.top),
  );
  return (
    width >= Math.min(card.width, viewport.width) * 0.5 &&
    height >= Math.min(card.height, viewport.height) * 0.5
  );
}

/** One observer per feed. DOM reads are batched; no polling or per-card timers. */
export function createExposureObserver(root: HTMLElement) {
  const targets = new Map<HTMLElement, () => void>();
  let visibleTargets = new Set<HTMLElement>();
  let frame: number | undefined;
  const viewport = () => {
    const box = root.getBoundingClientRect();
    const top = Math.max(0, box.top + root.clientTop);
    const left = Math.max(0, box.left + root.clientLeft);
    const bottom = Math.min(
      window.innerHeight,
      box.top + root.clientTop + root.clientHeight,
    );
    const right = Math.min(
      window.innerWidth,
      box.left + root.clientLeft + root.clientWidth,
    );
    return { top, left, bottom, right, width: right - left, height: bottom - top };
  };
  const check = () => {
    frame = undefined;
    if (document.visibilityState !== 'visible') {
      visibleTargets.clear();
      return;
    }
    const bounds = viewport();
    // Collect reads before callbacks can update React/DOM.
    const visible = [...targets].filter(
      ([element]) =>
        element.isConnected &&
        isMeaningfullyVisible(element.getBoundingClientRect(), bounds),
    );
    const previousVisible = visibleTargets;
    visibleTargets = new Set(visible.map(([element]) => element));
    // Only check the ledger when entering view, not on every scroll frame.
    for (const [element, onVisible] of visible) {
      if (!previousVisible.has(element) && targets.has(element)) onVisible();
    }
  };
  const schedule = () => {
    if (frame === undefined) frame = requestAnimationFrame(check);
  };
  const intersections =
    typeof IntersectionObserver === 'undefined'
      ? undefined
      : new IntersectionObserver(schedule, {
          root,
          rootMargin: '0px',
          threshold: [0, 0.5, 1],
        });
  const sizes =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
  sizes?.observe(root);
  root.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pageshow', schedule);
  return {
    observe(element: HTMLElement, onVisible: () => void) {
      targets.set(element, onVisible);
      intersections?.observe(element);
      sizes?.observe(element);
      schedule();
    },
    unobserve(element: HTMLElement) {
      targets.delete(element);
      visibleTargets.delete(element);
      intersections?.unobserve(element);
      sizes?.unobserve(element);
    },
    disconnect() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      intersections?.disconnect();
      sizes?.disconnect();
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('pageshow', schedule);
      targets.clear();
      visibleTargets.clear();
    },
  };
}
