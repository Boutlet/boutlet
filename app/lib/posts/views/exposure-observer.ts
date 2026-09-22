type Rect = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};

/** Large cards qualify against the viewport, not an unreachable half-card ratio. */
export function isMeaningfullyVisible(card: Rect, viewport: Rect, clip?: Rect) {
  if (
    card.width <= 0 ||
    card.height <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0 ||
    (clip && (clip.width <= 0 || clip.height <= 0))
  )
    return false;
  const width = Math.max(
    0,
    Math.min(card.right, viewport.right, clip?.right ?? Infinity) -
      Math.max(card.left, viewport.left, clip?.left ?? -Infinity),
  );
  const height = Math.max(
    0,
    Math.min(card.bottom, viewport.bottom, clip?.bottom ?? Infinity) -
      Math.max(card.top, viewport.top, clip?.top ?? -Infinity),
  );
  return (
    width >= Math.min(card.width, viewport.width, clip?.width ?? Infinity) * 0.5 &&
    height >= Math.min(card.height, viewport.height, clip?.height ?? Infinity) * 0.5
  );
}

/** One observer per feed. DOM reads are batched; no polling or per-card timers. */
export function createExposureObserver(
  root: HTMLElement,
  clipElement?: HTMLElement | null,
) {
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
    const clipBox = clipElement?.getBoundingClientRect();
    const clip =
      clipElement && clipBox
        ? {
            top: clipBox.top + clipElement.clientTop,
            left: clipBox.left + clipElement.clientLeft,
            bottom: clipBox.top + clipElement.clientTop + clipElement.clientHeight,
            right: clipBox.left + clipElement.clientLeft + clipElement.clientWidth,
            width: clipElement.isConnected ? clipElement.clientWidth : 0,
            height: clipElement.isConnected ? clipElement.clientHeight : 0,
          }
        : undefined;
    // Collect reads before callbacks can update React/DOM.
    const visible = [...targets].filter(
      ([element]) =>
        element.isConnected &&
        isMeaningfullyVisible(element.getBoundingClientRect(), bounds, clip),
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
  if (clipElement && clipElement !== root) {
    sizes?.observe(clipElement);
    clipElement.addEventListener('scroll', schedule, { passive: true });
  }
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
      if (clipElement && clipElement !== root) {
        clipElement.removeEventListener('scroll', schedule);
      }
      window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('pageshow', schedule);
      targets.clear();
      visibleTargets.clear();
    },
  };
}
