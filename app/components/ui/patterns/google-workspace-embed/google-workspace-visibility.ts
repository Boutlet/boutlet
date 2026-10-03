/** Start one iframe near the viewport; a late observer callback cannot load an unmounted block. */
export function observeWorkspaceVisibility(
  target: HTMLElement,
  start: () => void,
  browser: Window & { IntersectionObserver?: typeof IntersectionObserver },
  lazy = true,
) {
  let active = true;
  let started = false;
  let observer: IntersectionObserver | undefined;
  const load = () => {
    if (!active || started) return;
    started = true;
    observer?.disconnect();
    start();
  };
  if (lazy && typeof browser.IntersectionObserver === 'function') {
    observer = new browser.IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load();
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(target);
  } else {
    load();
  }
  return () => {
    active = false;
    observer?.disconnect();
  };
}
