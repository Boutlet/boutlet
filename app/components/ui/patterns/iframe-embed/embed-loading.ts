import {
  isListScrollRestoring,
  subscribeListScrollRestoration,
} from '~/lib/lists/list-restoration-state';

export type EmbedKind = 'social' | 'iframe';
export type EmbedProximity = {
  warm: boolean;
  near: boolean;
  visible: boolean;
  /** Distance outside the unexpanded scrollport, using observer geometry only. */
  distance: number;
};
type Browser = Window & {
  IntersectionObserver?: typeof IntersectionObserver;
  ResizeObserver?: typeof ResizeObserver;
};
type Listener = (state: EmbedProximity) => void;
const emptyProximity = (): EmbedProximity => ({
  warm: false,
  near: false,
  visible: false,
  distance: Infinity,
});

/** The app scrolls #root; drawers/editor panes may have a nearer scrollport. */
export function getEmbedScrollRoot(
  target: HTMLElement,
  browser: Window,
): HTMLElement | null {
  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    if (parent.id === 'root') return parent;
    const style = browser.getComputedStyle?.(parent);
    if (
      style &&
      /^(auto|scroll|overlay)$/.test(style.overflowY) &&
      parent.clientHeight > 0
    )
      return parent;
  }
  return null;
}

const LOAD_DISTANCE_MULTIPLIERS: Record<EmbedKind, { warm: number; near: number }> = {
  social: { warm: 3, near: 2 },
  iframe: { warm: 3, near: 2 },
};

export function embedLoadDistance(height: number, kind: EmbedKind, warm = false) {
  const viewport = Number.isFinite(height) && height > 0 ? height : 800;
  const policy = LOAD_DISTANCE_MULTIPLIERS[kind];
  return Math.round(viewport * (warm ? policy.warm : policy.near));
}

type Watch = {
  listeners: Set<Listener>;
  flags: { warm: boolean; near: boolean; visible: boolean };
  state: EmbedProximity;
};
type Bucket = { watch: (target: HTMLElement, listener: Listener) => () => void };
const observerPools = new WeakMap<
  Window,
  Map<HTMLElement | null, Map<EmbedKind, Bucket>>
>();

/** Pool observers by scrollport and policy, rather than making three per card. */
function proximityBucket(
  browser: Window,
  root: HTMLElement | null,
  kind: EmbedKind,
): Bucket {
  let roots = observerPools.get(browser);
  if (!roots) observerPools.set(browser, (roots = new Map()));
  let kinds = roots.get(root);
  if (!kinds) roots.set(root, (kinds = new Map()));
  const existing = kinds.get(kind);
  if (existing) return existing;
  const api = browser as Browser;
  const targets = new Map<HTMLElement, Watch>();
  let observers: IntersectionObserver[] = [];
  let version = 0;
  let height = -1;
  let disposed = false;
  const notify = (watch: Watch) => {
    watch.state = {
      ...watch.state,
      visible: watch.flags.visible,
      near: watch.flags.near || watch.flags.visible,
      warm: watch.flags.warm || watch.flags.near || watch.flags.visible,
    };
    for (const listener of [...watch.listeners]) listener({ ...watch.state });
  };
  const rebuild = () => {
    if (disposed) return;
    const nextHeight = root?.clientHeight || browser.innerHeight || 800;
    if (height === nextHeight && observers.length) return;
    height = nextHeight;
    const generation = ++version;
    for (const observer of observers) observer.disconnect();
    observers = [];
    const distances: [keyof Watch['flags'], number][] = [
      ['warm', embedLoadDistance(height, kind, true)],
      ['near', embedLoadDistance(height, kind)],
      ['visible', 0],
    ];
    // Both policies prepare connections/SDKs before admitting actual viewers.
    for (const [role, margin] of distances) {
      const observer = new api.IntersectionObserver!(
        (entries) => {
          if (disposed || generation !== version) return;
          for (const entry of entries) {
            const watch = targets.get(entry.target as HTMLElement);
            if (!watch) continue;
            watch.flags[role] = entry.isIntersecting;
            if (entry.rootBounds && entry.boundingClientRect) {
              watch.state.distance = Math.max(
                0,
                entry.boundingClientRect.top - (entry.rootBounds.bottom - margin),
                entry.rootBounds.top + margin - entry.boundingClientRect.bottom,
              );
            } else if (entry.isIntersecting) watch.state.distance = 0;
            notify(watch);
          }
        },
        { root, rootMargin: `${margin}px 0px` },
      );
      observers.push(observer);
      for (const target of targets.keys()) observer.observe(target);
    }
  };
  const resize =
    typeof api.ResizeObserver === 'function' ? new api.ResizeObserver(rebuild) : null;
  if (root) resize?.observe(root);
  browser.addEventListener?.('resize', rebuild);
  const bucket: Bucket = {
    watch(target, listener) {
      let watch = targets.get(target);
      if (!watch) {
        watch = {
          listeners: new Set(),
          flags: { warm: false, near: false, visible: false },
          state: emptyProximity(),
        };
        targets.set(target, watch);
        const alreadyObserving = observers.length > 0;
        rebuild();
        if (alreadyObserving) for (const observer of observers) observer.observe(target);
      }
      watch.listeners.add(listener);
      listener({ ...watch.state });
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        watch.listeners.delete(listener);
        if (!watch.listeners.size) {
          targets.delete(target);
          for (const observer of observers) observer.unobserve?.(target);
        }
        if (targets.size) return;
        disposed = true;
        version++;
        for (const observer of observers) observer.disconnect();
        resize?.disconnect();
        browser.removeEventListener?.('resize', rebuild);
        if (kinds.get(kind) === bucket) kinds.delete(kind);
        if (!kinds.size && roots.get(root) === kinds) roots.delete(root);
      };
    },
  };
  kinds.set(kind, bucket);
  return bucket;
}

/** Does not start network requests. Retention and loading share the same geometry. */
export function observeEmbedProximity(
  target: HTMLElement,
  listener: Listener,
  browser: Window = window,
  kind: EmbedKind = 'social',
): () => void {
  if (typeof (browser as Browser).IntersectionObserver !== 'function') {
    listener({ warm: true, near: true, visible: true, distance: 0 });
    return () => undefined;
  }
  return proximityBucket(browser, getEmbedScrollRoot(target, browser), kind).watch(
    target,
    listener,
  );
}

type Job = {
  priority: () => number;
  eligible: () => boolean;
  run: () => Promise<unknown> | void;
  finish: (error?: unknown) => void;
  started: boolean;
  cancelled: boolean;
};
type Queue = { active: number; waiting: Job[] };
const queues = new WeakMap<Window, Queue>();

function drain(browser: Window, queue: Queue) {
  const connection = (
    browser.navigator as (Navigator & { connection?: { saveData?: boolean } }) | undefined
  )?.connection;
  const limit = connection?.saveData
    ? 1
    : browser.innerWidth && browser.innerWidth < 768
      ? 2
      : 3;
  while (queue.active < limit) {
    const candidates = queue.waiting.filter((job) => !job.cancelled && job.eligible());
    const job = candidates.sort((a, b) => a.priority() - b.priority())[0];
    if (!job) break;
    queue.waiting.splice(queue.waiting.indexOf(job), 1);
    job.started = true;
    queue.active++;
    let released = false;
    const release = (error?: unknown) => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      queue.active--;
      job.finish(error);
      drain(browser, queue);
    };
    // Provider-specific 15/20s limits normally settle first. A broken callback
    // must not permanently block every other provider in this document.
    const timer = setTimeout(() => release(new Error('Embed render timed out')), 25_000);
    if (typeof timer === 'object' && 'unref' in timer) timer.unref();
    try {
      Promise.resolve(job.run()).then(() => release(), release);
    } catch (error) {
      release(error);
    }
  }
}

export type EmbedLoadOptions = {
  lazy?: boolean;
  kind?: EmbedKind;
  warmup?: () => Promise<unknown> | void;
  onError?: (error: unknown) => void;
};

/** SDK preparation is independent of render admission. Queued offscreen work
 * is discarded; work already running keeps its slot until it settles.
 */
export function observeEmbedLoad(
  target: HTMLElement,
  start: (signal: AbortSignal) => Promise<unknown> | void,
  browser: Window = window,
  { lazy = true, kind = 'social', warmup, onError }: EmbedLoadOptions = {},
): () => void {
  const root = getEmbedScrollRoot(target, browser);
  let queue = queues.get(browser);
  if (!queue) queues.set(browser, (queue = { active: 0, waiting: [] }));
  const currentQueue = queue;
  const controller = new AbortController();
  let active = true;
  let proximity = emptyProximity();
  let done = false;
  let running = false;
  let waitingForSdk = false;
  let epoch = 0;
  let ticket: Job | undefined;
  let prepared: Promise<unknown> | undefined;
  const allowed = () =>
    active &&
    browser.document?.visibilityState !== 'hidden' &&
    (proximity.visible || !root || !isListScrollRestoring(root));
  const near = () => allowed() && (!lazy || proximity.near);
  const discardWaiting = () => {
    epoch++;
    waitingForSdk = false;
    if (!ticket || ticket.started) return;
    ticket.cancelled = true;
    const index = currentQueue.waiting.indexOf(ticket);
    if (index !== -1) currentQueue.waiting.splice(index, 1);
    ticket = undefined;
  };
  const prepare = () => {
    if (!prepared) {
      try {
        prepared = Promise.resolve(warmup?.());
      } catch (error) {
        prepared = Promise.reject(error);
      }
      // A far-away SDK failure is reported only if its widget is later needed.
      void prepared.catch(() => undefined);
    }
    return prepared;
  };
  const fail = (error: unknown) => {
    if (!active || done) return;
    done = true;
    controller.abort();
    onError?.(error);
  };
  const reconcile = () => {
    if (!active || done) return;
    if (allowed() && (!lazy || proximity.warm)) prepare();
    if (!near()) {
      discardWaiting();
      return;
    }
    if (running || ticket || waitingForSdk) {
      drain(browser, currentQueue);
      return;
    }
    waitingForSdk = true;
    const generation = ++epoch;
    void prepare().then(
      () => {
        if (!active || done || generation !== epoch || !near()) return;
        waitingForSdk = false;
        ticket = {
          started: false,
          cancelled: false,
          eligible: near,
          priority: () => (proximity.visible ? 0 : 1_000_000 + proximity.distance),
          run() {
            running = true;
            return start(controller.signal);
          },
          finish(error) {
            ticket = undefined;
            if (!active || done) return;
            if (error !== undefined) fail(error);
            else done = true;
          },
        };
        currentQueue.waiting.push(ticket);
        drain(browser, currentQueue);
      },
      (error) => {
        if (active && generation === epoch && near()) fail(error);
      },
    );
  };
  const stop = observeEmbedProximity(
    target,
    (state) => {
      proximity = state;
      reconcile();
    },
    browser,
    kind,
  );
  const unsubscribe = root
    ? subscribeListScrollRestoration(root, reconcile)
    : () => undefined;
  browser.document?.addEventListener?.('visibilitychange', reconcile);
  return () => {
    if (!active) return;
    active = false;
    discardWaiting();
    stop();
    unsubscribe();
    browser.document?.removeEventListener?.('visibilitychange', reconcile);
    controller.abort();
  };
}
