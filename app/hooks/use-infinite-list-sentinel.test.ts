import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import * as prefetchPolicy from '~/lib/lists/list-prefetch';
import * as restorationState from '~/lib/lists/list-restoration-state';

import type { useInfiniteListSentinel } from './use-infinite-list-sentinel';

type Options = Parameters<typeof useInfiniteListSentinel>[0];
type Effect = {
  setup: () => void | (() => void);
  cleanup?: () => void;
  deps: unknown[];
};

class Surface {
  readonly listeners = new Map<string, Set<() => void>>();
  addEventListener(name: string, listener: () => void) {
    const callbacks = this.listeners.get(name) ?? new Set();
    callbacks.add(listener);
    this.listeners.set(name, callbacks);
  }
  removeEventListener(name: string, listener: () => void) {
    this.listeners.get(name)?.delete(listener);
  }
  emit(name: string) {
    for (const listener of [...(this.listeners.get(name) ?? [])]) listener();
  }
}

function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

/** Execute the production hook with real policy/state and controlled browser scheduling. */
function harness(initial: Partial<Options> = {}) {
  const root = Object.assign(new Surface(), {
    scrollTop: 1000,
    clientHeight: 800,
    rectReads: 0,
    getBoundingClientRect() {
      this.rectReads++;
      return { top: 100, bottom: 100 + this.clientHeight };
    },
  });
  const footer = {
    hidden: false,
    offset: 10_000,
    rectReads: 0,
    getClientRects() {
      return this.hidden ? [] : [{}];
    },
    getBoundingClientRect() {
      this.rectReads++;
      return {
        top: 100 + this.offset - root.scrollTop - 1,
        bottom: 100 + this.offset - root.scrollTop,
      };
    },
  };
  const document = Object.assign(new Surface(), { visibilityState: 'visible' });
  const window = new Surface();
  const frames = new Map<number, () => void>();
  const observers: {
    callback: (entries: { isIntersecting: boolean }[]) => void;
    options: { root: unknown; rootMargin: string };
    active: boolean;
  }[] = [];
  const resizeObservers: { callback: () => void; active: boolean }[] = [];
  const boundaryListeners = new Set<() => void>();
  const loads: ReturnType<typeof deferred>[] = [];
  let boundary: number | null = 50_000;
  const boundaryRef = {
    current: {
      getLoadBoundaryOffset: () => boundary,
      subscribe: (listener: () => void) => {
        boundaryListeners.add(listener);
        return () => boundaryListeners.delete(listener);
      },
    },
  };
  const loadMore = () => {
    const next = deferred();
    loads.push(next);
    return next.promise;
  };
  let options: Options = {
    enabled: true,
    loadMore,
    viewportMultiplier: 2,
    scopeKey: 'home',
    progressKey: 'first',
    loadedPageCount: 1,
    itemCount: 20,
    boundaryRef,
    ...initial,
  };
  const refs: { current: unknown }[] = [];
  const effects: Effect[] = [];
  let pending: number[] = [];
  let refIndex = 0;
  let effectIndex = 0;
  let sequence = 0;
  const owner = {};
  const registerEffect = (setup: Effect['setup'], deps: unknown[]) => {
    const index = effectIndex++;
    const previous = effects[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      effects[index] = { setup, deps, cleanup: previous?.cleanup };
      pending.push(index);
    }
  };
  const exports = {} as typeof import('./use-infinite-list-sentinel');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-infinite-list-sentinel.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === 'react')
        return {
          useRef: (value: unknown) => {
            const index = refIndex++;
            if (!(index in refs)) refs[index] = { current: value };
            return refs[index];
          },
          useLayoutEffect: registerEffect,
          useEffect: registerEffect,
        };
      if (id === '~/lib/lists/list-prefetch') return prefetchPolicy;
      if (id === '~/lib/lists/list-restoration-state') return restorationState;
      if (id === '~/stores/use-root-scroll-store')
        return {
          useRootScrollStore: (select: (state: { rootEl: unknown }) => unknown) =>
            select({ rootEl: root }),
        };
      throw new Error(`Unexpected import ${id}`);
    },
    document,
    window,
    IntersectionObserver: class {
      readonly record: (typeof observers)[number];
      constructor(
        callback: (typeof observers)[number]['callback'],
        settings: (typeof observers)[number]['options'],
      ) {
        this.record = { callback, options: settings, active: true };
        observers.push(this.record);
      }
      observe() {}
      disconnect() {
        this.record.active = false;
      }
    },
    ResizeObserver: class {
      readonly record: (typeof resizeObservers)[number];
      constructor(callback: () => void) {
        this.record = { callback, active: true };
        resizeObservers.push(this.record);
      }
      observe() {}
      disconnect() {
        this.record.active = false;
      }
    },
    requestAnimationFrame: (callback: () => void) => {
      const id = ++sequence;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
  });
  const render = (next: Partial<Options> = {}) => {
    options = { ...options, ...next };
    refIndex = 0;
    effectIndex = 0;
    pending = [];
    const ref = exports.useInfiniteListSentinel(options);
    ref.current = footer as unknown as HTMLDivElement;
    for (const index of pending) effects[index].cleanup?.();
    for (const index of pending)
      effects[index].cleanup = effects[index].setup() || undefined;
  };
  const notifyBoundary = () => {
    for (const listener of boundaryListeners) listener();
  };
  return {
    root,
    footer,
    document,
    window,
    frames,
    observers,
    resizeObservers,
    loads,
    loadMore,
    render,
    strictReplay() {
      for (const effect of effects) effect.cleanup?.();
      for (const effect of effects) effect.cleanup = effect.setup() || undefined;
    },
    boundary(value: number | null) {
      boundary = value;
      notifyBoundary();
    },
    intersect(value = true) {
      for (const observer of observers)
        if (observer.active) observer.callback([{ isIntersecting: value }]);
    },
    resize() {
      for (const observer of resizeObservers) if (observer.active) observer.callback();
    },
    restoring(active: boolean) {
      restorationState.claimListScrollRestoration(
        root as unknown as HTMLElement,
        owner,
        active,
      );
    },
    flushFrames() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback();
    },
    async resolve(index: number, result: unknown = { isError: false }) {
      loads[index].resolve(result);
      await Promise.resolve();
      await Promise.resolve();
    },
    async reject(index: number) {
      loads[index].reject(new Error('request failed'));
      await Promise.resolve();
      await Promise.resolve();
    },
    unmount() {
      for (const effect of effects) effect.cleanup?.();
      restorationState.releaseListScrollRestoration(
        root as unknown as HTMLElement,
        owner,
      );
    },
  };
}

test('Masonry preloads two viewports ahead and list preloads one and a half', () => {
  for (const [viewportMultiplier, distance] of [
    [2, 1600],
    [1.5, 1200],
  ]) {
    const app = harness({ viewportMultiplier });
    app.render();
    assert.equal(app.observers.at(-1)?.options.rootMargin, `0px 0px ${distance}px 0px`);
    app.boundary(app.root.scrollTop + app.root.clientHeight + distance + 1);
    app.flushFrames();
    assert.equal(app.loads.length, 0);
    app.boundary(app.root.scrollTop + app.root.clientHeight + distance);
    app.flushFrames();
    assert.equal(app.loads.length, 1);
    app.unmount();
  }
});

test('unmeasured virtual geometry never falls back to a misleading early sentinel', () => {
  const app = harness();
  app.boundary(null);
  app.render();
  app.intersect();
  app.flushFrames();
  assert.equal(app.loads.length, 0);
  app.boundary(3000);
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  app.unmount();
});

test('a jumped-over shortest lane still preloads while its loaded footer is ahead', () => {
  const app = harness();
  app.root.scrollTop = 3000;
  app.footer.offset = 4500;
  app.boundary(2500);
  app.render();
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  app.unmount();
});

test('hidden, past, background and restoring feeds wait and resume without a data change', () => {
  for (const reason of ['hidden', 'past', 'background', 'restoring'] as const) {
    const app = harness();
    app.boundary(2000);
    if (reason === 'hidden') app.footer.hidden = true;
    if (reason === 'past') app.footer.offset = 500;
    if (reason === 'background') app.document.visibilityState = 'hidden';
    if (reason === 'restoring') app.restoring(true);
    app.render();
    app.intersect();
    app.flushFrames();
    assert.equal(app.loads.length, 0, `${reason} feed must not download`);
    if (reason === 'hidden') {
      app.footer.hidden = false;
      app.boundary(2000);
    }
    if (reason === 'past') {
      app.footer.offset = 4500;
      app.root.emit('scroll');
    }
    if (reason === 'background') {
      app.document.visibilityState = 'visible';
      app.document.emit('visibilitychange');
    }
    if (reason === 'restoring') app.restoring(false);
    app.flushFrames();
    assert.equal(app.loads.length, 1, `${reason} feed can resume`);
    app.unmount();
  }
});

test('scroll and resize bursts share one check; resized viewports update the margin', () => {
  const app = harness();
  app.root.scrollTop = 0;
  app.root.clientHeight = 400;
  app.boundary(1300);
  app.render();
  app.flushFrames();
  assert.equal(app.loads.length, 0);
  const old = app.observers.at(-1)!;
  assert.equal(old.options.rootMargin, '0px 0px 800px 0px');
  app.root.clientHeight = 600;
  app.resize();
  app.resize();
  app.root.emit('scroll');
  app.root.emit('scroll');
  app.window.emit('resize');
  assert.equal(app.frames.size, 1);
  assert.equal(app.footer.rectReads, 1, 'queued checks do not synchronously read layout');
  assert.equal(old.active, false);
  assert.equal(app.observers.at(-1)?.options.rootMargin, '0px 0px 1200px 0px');
  app.flushFrames();
  assert.equal(app.footer.rectReads, 2);
  assert.equal(app.loads.length, 1);
  app.unmount();
});

test('inflight and settled cursors survive effect replacement and StrictMode replay', async () => {
  const app = harness();
  app.boundary(2000);
  app.render();
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  app.render({ loadMore: () => app.loadMore() });
  app.strictReplay();
  app.root.emit('scroll');
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  await app.resolve(0);
  app.flushFrames();
  app.render({ loadMore: () => app.loadMore() });
  app.flushFrames();
  assert.equal(app.loads.length, 1, 'no repeated request without new page progress');
  app.unmount();
});

test('new cursor progress waits for its current request to settle and then continues once', async () => {
  const app = harness();
  app.boundary(2000);
  app.render();
  app.flushFrames();
  app.render({ progressKey: 'second-page', loadedPageCount: 2, itemCount: 40 });
  app.flushFrames();
  assert.equal(
    app.loads.length,
    1,
    'cache progress must not overlap its request promise',
  );
  await app.resolve(0);
  app.flushFrames();
  assert.equal(
    app.loads.length,
    2,
    'the current committed effect resumes after settling',
  );
  await app.resolve(1);
  app.flushFrames();
  assert.equal(app.loads.length, 2);
  app.unmount();
});

test('a caller automatic-load cap disables continuation even when a request settles late', async () => {
  const app = harness({ itemCount: 80, loadedPageCount: 4 });
  app.boundary(2000);
  app.render();
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  app.render({
    enabled: false,
    progressKey: 'page-5',
    loadedPageCount: 5,
    itemCount: 100,
  });
  await app.resolve(0);
  app.root.emit('scroll');
  app.intersect();
  app.resize();
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  app.render({ progressKey: 'manual-page-6', loadedPageCount: 6, itemCount: 120 });
  app.flushFrames();
  assert.equal(
    app.loads.length,
    1,
    'manual loading beyond the cap cannot reenable automation',
  );
  app.unmount();
});

test('a late previous-scope promise cannot unlock the new scope inflight request', async () => {
  const app = harness();
  app.boundary(2000);
  app.render();
  app.flushFrames();
  app.render({ scopeKey: 'channel' });
  app.flushFrames();
  assert.equal(app.loads.length, 2);
  await app.resolve(0);
  app.root.emit('scroll');
  app.flushFrames();
  assert.equal(app.loads.length, 2);
  await app.resolve(1);
  app.flushFrames();
  assert.equal(app.loads.length, 2);
  app.unmount();
});

test('resolved Query errors and rejected requests stop retries until a successful manual page', async () => {
  for (const outcome of ['error', 'combined-error', 'rejection'] as const) {
    const app = harness();
    app.boundary(2000);
    app.render();
    app.flushFrames();
    if (outcome === 'rejection') await app.reject(0);
    else
      await app.resolve(
        0,
        outcome === 'error' ? { isError: true } : [{ isError: false }, { isError: true }],
      );
    app.flushFrames();
    app.root.emit('scroll');
    app.resize();
    app.flushFrames();
    assert.equal(app.loads.length, 1);
    app.render({ progressKey: 'manual-page', loadedPageCount: 2, itemCount: 40 });
    app.flushFrames();
    assert.equal(app.loads.length, 2);
    app.unmount();
  }
});

test('cleanup cancels queued checks and ignores late observer callbacks and resolutions', async () => {
  const app = harness();
  app.boundary(2000);
  app.render();
  const oldObserver = app.observers.at(-1)!;
  app.unmount();
  oldObserver.callback([{ isIntersecting: true }]);
  app.root.emit('scroll');
  app.flushFrames();
  assert.equal(app.loads.length, 0);
  assert.equal(app.frames.size, 0);
  assert.equal(
    app.resizeObservers.every((observer) => !observer.active),
    true,
  );

  const pending = harness();
  pending.boundary(2000);
  pending.render();
  pending.flushFrames();
  pending.unmount();
  await pending.resolve(0);
  assert.equal(pending.frames.size, 0);
  pending.flushFrames();
  assert.equal(pending.loads.length, 1);
});

test('legacy lists retain their 400px observer behavior without progress metadata', async () => {
  const app = harness({
    viewportMultiplier: undefined,
    boundaryRef: undefined,
    progressKey: undefined,
    loadedPageCount: undefined,
    itemCount: undefined,
  });
  app.render();
  assert.equal(app.observers.at(-1)?.options.rootMargin, '0px 0px 400px 0px');
  app.flushFrames();
  assert.equal(app.loads.length, 0);
  app.intersect();
  app.flushFrames();
  assert.equal(app.loads.length, 1);
  await app.resolve(0);
  app.intersect();
  app.flushFrames();
  assert.equal(
    app.loads.length,
    1,
    'one observer lifetime does not loop without metadata',
  );
  app.render({ loadMore: () => app.loadMore() });
  app.intersect();
  app.flushFrames();
  assert.equal(
    app.loads.length,
    2,
    'the existing caller can advance its next-page closure',
  );
  app.unmount();
});
