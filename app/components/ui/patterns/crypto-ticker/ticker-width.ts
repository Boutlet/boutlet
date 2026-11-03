type Listener = (wide: boolean) => void;
type Watch = { wide: boolean; listeners: Set<Listener> };
type Pool = { watch: (target: HTMLElement, listener: Listener) => () => void };
const pools = new WeakMap<Window, Pool>();

/** Matches the 520px container query; width only controls fetching, not layout. */
export function observeTickerWidth(target: HTMLElement, listener: Listener) {
  const browser = target.ownerDocument.defaultView;
  if (!browser) return () => {};
  let pool = pools.get(browser);
  if (!pool) {
    const watches = new Map<HTMLElement, Watch>();
    const update = (element: HTMLElement, width: number) => {
      const watch = watches.get(element);
      const wide = width >= 520;
      if (!watch || watch.wide === wide) return;
      watch.wide = wide;
      watch.listeners.forEach((notify) => notify(wide));
    };
    const resize = () =>
      watches.forEach((_, element) => update(element, element.clientWidth));
    const Observer = (browser as Window & { ResizeObserver?: typeof ResizeObserver })
      .ResizeObserver;
    const observer = Observer
      ? new Observer((entries) => {
          entries.forEach((entry) =>
            update(entry.target as HTMLElement, entry.contentRect.width),
          );
        })
      : null;
    if (!observer) browser.addEventListener('resize', resize);
    pool = {
      watch(element, notify) {
        let watch = watches.get(element);
        if (!watch) {
          watch = { wide: element.clientWidth >= 520, listeners: new Set() };
          watches.set(element, watch);
          observer?.observe(element);
        }
        watch.listeners.add(notify);
        notify(watch.wide);
        return () => {
          watch.listeners.delete(notify);
          if (!watch.listeners.size) {
            observer?.unobserve(element);
            watches.delete(element);
          }
          if (!watches.size) {
            observer?.disconnect();
            browser.removeEventListener('resize', resize);
            pools.delete(browser);
          }
        };
      },
    };
    pools.set(browser, pool);
  }
  return pool.watch(target, listener);
}
