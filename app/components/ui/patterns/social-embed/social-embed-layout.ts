import {
  getSocialEmbedHeightCache,
  type SocialEmbedHeightIdentity,
} from './social-embed-height-cache';

export type SocialEmbedLayout = {
  naturalHeight?: number;
  reservedHeight?: number;
  previewHeight: number;
};

/** Observe visible SDK content, not the fixed-height preview/Skeleton viewport. */
export function observeSocialEmbedLayout(
  target: HTMLElement,
  viewport: HTMLElement,
  identity: SocialEmbedHeightIdentity,
  onChange: (layout: SocialEmbedLayout) => void,
  browser: Window = window,
  heightProperty = '--social-preview-height',
) {
  const cache = getSocialEmbedHeightCache(browser);
  let widget: HTMLElement | undefined;
  let frame: HTMLElement | undefined;
  let ready = false;
  let disposed = false;
  let animationFrame: number | undefined;
  let cacheTimer: ReturnType<typeof setTimeout> | undefined;
  let previous: SocialEmbedLayout | undefined;
  let lastWidth = 0;
  let stableSample: { width: number; height: number } | undefined;
  let revision = 0;

  const measure = () => {
    if (disposed) return;
    const width = target.getBoundingClientRect().width;
    const previewHeight =
      Number.parseFloat(
        browser.getComputedStyle(viewport).getPropertyValue(heightProperty),
      ) || 400;
    const frameHeight = frame?.getBoundingClientRect().height ?? 0;
    const naturalHeight =
      ready && frameHeight >= 100
        ? Math.ceil(Math.max(target.getBoundingClientRect().height, target.scrollHeight))
        : undefined;
    const layout: SocialEmbedLayout = {
      naturalHeight,
      reservedHeight: naturalHeight ?? cache.get(identity, width),
      previewHeight,
    };
    if (
      !previous ||
      previous.naturalHeight !== layout.naturalHeight ||
      previous.reservedHeight !== layout.reservedHeight ||
      previous.previewHeight !== layout.previewHeight
    ) {
      previous = layout;
      onChange(layout);
    }
    const frameWidth = frame?.getBoundingClientRect().width ?? 0;
    if (naturalHeight && width > 0 && Math.abs(frameWidth - width) <= 1) {
      // Wait through transient SDK reflow before caching a new width/height pair.
      if (width !== lastWidth) revision++;
      lastWidth = width;
      const currentRevision = revision;
      if (cacheTimer) clearTimeout(cacheTimer);
      cacheTimer = setTimeout(() => {
        if (!disposed && revision === currentRevision) {
          stableSample = { width, height: naturalHeight };
          cache.set(identity, width, naturalHeight);
        }
      }, 150);
    }
  };
  const schedule = () => {
    if (disposed || animationFrame !== undefined) return;
    animationFrame = browser.requestAnimationFrame(() => {
      animationFrame = undefined;
      measure();
    });
  };
  const ResizeObserverClass = (
    browser as Window & { ResizeObserver?: typeof ResizeObserver }
  ).ResizeObserver;
  const observer = ResizeObserverClass ? new ResizeObserverClass(schedule) : undefined;
  observer?.observe(target);
  observer?.observe(viewport);
  browser.addEventListener('resize', schedule);
  // Called from a layout effect so repeat visits restore cached space before paint.
  measure();

  return {
    ready(element: HTMLElement) {
      widget = element;
      frame =
        element.tagName === 'IFRAME'
          ? element
          : (element.querySelector<HTMLElement>('iframe') ?? element);
      ready = true;
      observer?.observe(widget);
      if (frame !== widget) observer?.observe(frame);
      measure();
    },
    refresh: schedule,
    dispose() {
      disposed = true;
      observer?.disconnect();
      browser.removeEventListener('resize', schedule);
      if (animationFrame !== undefined) browser.cancelAnimationFrame(animationFrame);
      if (cacheTimer) clearTimeout(cacheTimer);
      // Preserve the last stable visible geometry even on immediate navigation away.
      if (stableSample) cache.set(identity, stableSample.width, stableSample.height);
    },
  };
}

/** Complement inert with tabindex restoration for iframe-specific browser behavior. */
export function setSocialFrameInteractive(
  frame: HTMLIFrameElement,
  interactive: boolean,
) {
  const previousTabIndex = frame.getAttribute('tabindex');
  if (!interactive) frame.setAttribute('tabindex', '-1');
  return () => {
    if (previousTabIndex === null) frame.removeAttribute('tabindex');
    else frame.setAttribute('tabindex', previousTabIndex);
  };
}
