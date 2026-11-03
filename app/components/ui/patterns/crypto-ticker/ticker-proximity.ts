import { getEmbedScrollRoot } from '~/components/ui/patterns/iframe-embed/embed-loading';

export type TickerProximity = { near: boolean; visible: boolean };
type Listener = (state: TickerProximity) => void;
type Browser = Window & {
  IntersectionObserver?: typeof IntersectionObserver;
  ResizeObserver?: typeof ResizeObserver;
};
type Watch = { state: TickerProximity; listeners: Set<Listener> };
type Pool = { watch: (target: HTMLElement, listener: Listener) => () => void };
const pools = new WeakMap<Window, Map<HTMLElement | null, Pool>>();

/** Native data widgets share two observers per scrollport, without iframe load slots. */
export function observeTickerProximity(target: HTMLElement, listener: Listener) {
  const browser = target.ownerDocument.defaultView as Browser | null;
  if (!browser) return () => {};
  if (!browser.IntersectionObserver) {
    listener({ near: true, visible: true });
    return () => {};
  }
  const root = getEmbedScrollRoot(target, browser);
  let roots = pools.get(browser);
  if (!roots) pools.set(browser, (roots = new Map()));
  let pool = roots.get(root);
  if (!pool) {
    const watches = new Map<HTMLElement, Watch>();
    let observers: IntersectionObserver[] = [];
    let height = 0;
    let generation = 0;
    const rebuild = () => {
      const nextHeight = root?.clientHeight || browser.innerHeight || 800;
      if (height === nextHeight && observers.length) return;
      height = nextHeight;
      const version = ++generation;
      observers.forEach((observer) => observer.disconnect());
      observers = (['near', 'visible'] as const).map((role) => {
        const observer = new browser.IntersectionObserver!(
          (entries) => {
            if (version !== generation) return;
            for (const entry of entries) {
              const watch = watches.get(entry.target as HTMLElement);
              if (!watch) continue;
              watch.state = { ...watch.state, [role]: entry.isIntersecting };
              const state = {
                visible: watch.state.visible,
                near: watch.state.near || watch.state.visible,
              };
              watch.listeners.forEach((notify) => notify(state));
            }
          },
          { root, rootMargin: `${role === 'near' ? height : 0}px 0px` },
        );
        watches.forEach((_, element) => observer.observe(element));
        return observer;
      });
    };
    const resize = browser.ResizeObserver ? new browser.ResizeObserver(rebuild) : null;
    if (root) resize?.observe(root);
    browser.addEventListener('resize', rebuild);
    pool = {
      watch(element, notify) {
        let watch = watches.get(element);
        if (!watch) {
          watch = { state: { near: false, visible: false }, listeners: new Set() };
          watches.set(element, watch);
          rebuild();
          observers.forEach((observer) => observer.observe(element));
        }
        watch.listeners.add(notify);
        notify({ ...watch.state, near: watch.state.near || watch.state.visible });
        return () => {
          watch.listeners.delete(notify);
          if (!watch.listeners.size) {
            watches.delete(element);
            observers.forEach((observer) => observer.unobserve(element));
          }
          if (!watches.size) {
            generation++;
            observers.forEach((observer) => observer.disconnect());
            resize?.disconnect();
            browser.removeEventListener('resize', rebuild);
            roots.delete(root);
          }
        };
      },
    };
    roots.set(root, pool);
  }
  return pool.watch(target, listener);
}
