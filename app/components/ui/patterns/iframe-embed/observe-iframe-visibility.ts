import { observeEmbedLoad } from './embed-loading';

/** Compatibility entry point for iframe viewers using the shared preload policy. */
export function observeIframeVisibility(
  target: HTMLElement,
  start: () => void,
  browser: Window & { IntersectionObserver?: typeof IntersectionObserver },
  lazy = true,
) {
  return observeEmbedLoad(target, () => start(), browser, { lazy, kind: 'iframe' });
}
