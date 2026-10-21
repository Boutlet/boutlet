import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import { hashKey } from '@tanstack/react-query';
import ts from 'typescript';

import * as restorationState from '~/lib/lists/list-restoration-state';
import * as snapshots from '~/lib/lists/list-scroll-snapshot';

import type { useListScrollRestoration } from './use-list-scroll-restoration';

type Options = Parameters<typeof useListScrollRestoration>[0];
type Effect = {
  setup: () => void | (() => void);
  cleanup?: () => void;
  deps: unknown[];
};
type Page = {
  key: string;
  pathname: string;
  search?: string;
  navigationType?: 'POP' | 'PUSH' | 'REPLACE';
  options: Options;
};

class Surface {
  listeners = new Map<string, Set<() => void>>();
  addEventListener(name: string, listener: () => void) {
    const listeners = this.listeners.get(name) ?? new Set();
    listeners.add(listener);
    this.listeners.set(name, listeners);
  }
  removeEventListener(name: string, listener: () => void) {
    this.listeners.get(name)?.delete(listener);
  }
  emit(name: string) {
    for (const listener of this.listeners.get(name) ?? []) listener();
  }
}

class ScrollRoot extends Surface {
  private top = 0;
  scrollHeight = 10_000;
  clientHeight = 600;
  clientTop = 2;
  style = { scrollBehavior: 'smooth' };
  get scrollTop() {
    return this.top;
  }
  set scrollTop(value: number) {
    this.top = Math.max(0, Math.min(value, this.scrollHeight - this.clientHeight));
  }
  getBoundingClientRect() {
    return { top: 100, bottom: 700, height: 600 };
  }
}

class Content {
  isConnected = true;
  queryCount = 0;
  rectCount = 0;
  constructor(
    readonly root: ScrollRoot,
    readonly items: { id: string; offset: number; height: number }[] = [],
  ) {}
  querySelectorAll() {
    this.queryCount++;
    return this.items.map((item) => ({
      dataset: { listItemId: item.id },
      getBoundingClientRect: () => {
        this.rectCount++;
        const top = 102 + item.offset - this.root.scrollTop;
        return { top, bottom: top + item.height, height: item.height };
      },
    }));
  }
}

/** Model refs, layout-effect commits and the inner scroll root while running the real hook. */
function harness() {
  const root = new ScrollRoot();
  const document = new Surface();
  const store = snapshots.createListScrollSnapshotStore();
  const frames = new Map<number, () => void>();
  const timers = new Map<number, () => void>();
  const observers: { callback: () => void; active: boolean }[] = [];
  let sequence = 0;
  let page: Page;
  let current: {
    content: Content;
    refs: { current: unknown }[];
    effects: Effect[];
    pending: number[];
  };
  let refIndex = 0;
  let effectIndex = 0;
  const exports = {} as typeof import('./use-list-scroll-restoration');
  const source = ts.transpileModule(
    readFileSync(new URL('./use-list-scroll-restoration.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === '@tanstack/react-query') return { hashKey };
      if (id === 'react')
        return {
          useRef: (initial: unknown) => {
            const index = refIndex++;
            if (!(index in current.refs)) current.refs[index] = { current: initial };
            return current.refs[index];
          },
          useLayoutEffect: (setup: Effect['setup'], deps: unknown[]) => {
            const index = effectIndex++;
            const previous = current.effects[index];
            if (
              !previous ||
              deps.some((value, i) => !Object.is(value, previous.deps[i]))
            ) {
              current.effects[index] = { setup, deps, cleanup: previous?.cleanup };
              current.pending.push(index);
            }
          },
        };
      if (id === 'react-router')
        return {
          useLocation: () => ({
            key: page.key,
            pathname: page.pathname,
            search: page.search ?? '',
          }),
          useNavigationType: () => page.navigationType ?? 'PUSH',
        };
      if (id === '~/lib/lists/list-scroll-snapshot')
        return { ...snapshots, listScrollSnapshots: store };
      if (id === '~/lib/lists/list-restoration-state') return restorationState;
      if (id === '~/stores/use-root-scroll-store')
        return {
          useRootScrollStore: (select: (value: { rootEl: ScrollRoot }) => unknown) =>
            select({ rootEl: root }),
        };
      throw new Error(`Unexpected import ${id}`);
    },
    document,
    ResizeObserver: class {
      readonly observer: { callback: () => void; active: boolean };
      constructor(callback: () => void) {
        this.observer = { callback, active: true };
        observers.push(this.observer);
      }
      observe() {}
      disconnect() {
        this.observer.active = false;
      }
    },
    requestAnimationFrame: (callback: () => void) => {
      const id = ++sequence;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    setTimeout: (callback: () => void) => {
      const id = ++sequence;
      timers.set(id, callback);
      return id;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });

  const commit = (next: Page) => {
    page = next;
    refIndex = 0;
    effectIndex = 0;
    current.pending = [];
    const ref = exports.useListScrollRestoration<HTMLElement>(page.options);
    ref.current = current.content as unknown as HTMLElement;
    for (const index of current.pending) current.effects[index].cleanup?.();
    for (const index of current.pending) {
      const effect = current.effects[index];
      effect.cleanup = effect.setup() || undefined;
    }
  };
  const unmount = () => {
    if (!current) return;
    current.content.isConnected = false;
    for (const effect of current.effects) effect.cleanup?.();
  };
  return {
    root,
    document,
    frames,
    timers,
    observers,
    isRestoring: () =>
      restorationState.isListScrollRestoring(root as unknown as HTMLElement),
    subscribeRestoration: (listener: () => void) =>
      restorationState.subscribeListScrollRestoration(
        root as unknown as HTMLElement,
        listener,
      ),
    rows: () =>
      new Content(
        root,
        Array.from({ length: 40 }, (_, i) => ({
          id: `asset-${i}`,
          offset: i * 200,
          height: 200,
        })),
      ),
    detail: () => new Content(root),
    mount(next: Page, content: Content) {
      unmount();
      content.isConnected = true;
      current = { content, refs: [], effects: [], pending: [] };
      commit(next);
    },
    update: commit,
    scroll(top: number) {
      root.scrollTop = top;
      root.emit('scroll');
    },
    resize() {
      for (const observer of observers) if (observer.active) observer.callback();
    },
    flushFrames() {
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback();
    },
    finishRestoreWindow() {
      const pending = [...timers.values()];
      timers.clear();
      for (const callback of pending) callback();
    },
    snapshot(key: string, options: Options) {
      return store.get(
        snapshots.createListScrollKey(
          options.scopeKey,
          key,
          hashKey(options.queryKey),
          options.viewKey,
        ),
      );
    },
    unmount,
  };
}

function listOptions(extra: Partial<Options> = {}): Options {
  return {
    queryKey: ['markets', 'assets', { exchange: 'upbit', quote: 'KRW' }],
    scopeKey: 'anonymous',
    ready: true,
    itemCount: 40,
    viewKey: 'grid',
    ...extra,
  };
}

function detailOptions(symbol = 'BTC', extra: Partial<Options> = {}): Options {
  return {
    queryKey: ['markets', 'detail', symbol],
    scopeKey: 'anonymous',
    ready: true,
    itemCount: 1,
    viewKey: 'detail',
    preserveScrollOnSearchChange: true,
    ...extra,
  };
}

test('a deeply scrolled market list opens detail at the top and browser POP restores the original list', () => {
  const app = harness();
  const options = listOptions();
  app.mount({ key: 'list-entry', pathname: '/markets', options }, app.rows());
  app.scroll(1_800);
  assert.equal(app.snapshot('list-entry', options)?.scrollTop, 1_800);
  app.mount(
    { key: 'detail-entry', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  assert.equal(app.root.scrollTop, 0);
  assert.equal(
    app.root.style.scrollBehavior,
    'smooth',
    'instant reset restores the previous CSS behavior',
  );
  app.scroll(700);
  app.mount(
    { key: 'list-entry', pathname: '/markets', navigationType: 'POP', options },
    app.rows(),
  );
  assert.equal(app.root.scrollTop, 1_800);
  assert.equal(
    app.snapshot('list-entry', options)?.scrollTop,
    1_800,
    'detail cleanup cannot overwrite the list snapshot',
  );
  app.unmount();
});

test('scroll and virtual commits share one geometry capture per frame', () => {
  const app = harness();
  const content = app.rows();
  let notifyGeometry: (() => void) | undefined;
  const options = listOptions({
    virtualizerRef: {
      current: {
        getItemOffset: () => null,
        subscribe: (listener) => {
          notifyGeometry = listener;
          return () => {
            notifyGeometry = undefined;
          };
        },
      },
    },
  });
  app.mount({ key: 'list-entry', pathname: '/markets', options }, content);
  const initialQueries = content.queryCount;
  const initialRects = content.rectCount;

  app.root.emit('wheel');
  app.scroll(1_100);
  app.scroll(1_850);
  notifyGeometry?.();
  notifyGeometry?.();
  assert.equal(content.queryCount, initialQueries, 'scroll never reads item layout');
  assert.equal(content.rectCount, initialRects);
  assert.equal(app.frames.size, 1);
  assert.equal(app.snapshot('list-entry', options)?.scrollTop, 1_850);
  assert.equal(app.snapshot('list-entry', options)?.anchorId, 'asset-9');
  assert.equal(app.snapshot('list-entry', options)?.anchorOffset, -50);

  app.flushFrames();
  assert.equal(content.queryCount, initialQueries + 1);
  assert.equal(content.rectCount, initialRects + content.items.length);
  assert.equal(app.frames.size, 0);
  app.unmount();
});

test('an immediate navigation saves the latest scroll without reading removed content', () => {
  const app = harness();
  const content = app.rows();
  const options = listOptions();
  app.mount({ key: 'list-entry', pathname: '/markets', options }, content);
  const initialQueries = content.queryCount;
  app.scroll(1_850);
  assert.equal(app.frames.size, 1);

  app.mount(
    { key: 'detail-entry', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  assert.equal(content.queryCount, initialQueries);
  assert.equal(app.frames.size, 0, 'cleanup cancels the obsolete geometry capture');
  assert.equal(app.snapshot('list-entry', options)?.scrollTop, 1_850);
  assert.equal(app.snapshot('list-entry', options)?.anchorId, 'asset-9');

  app.mount(
    { key: 'list-entry', pathname: '/markets', navigationType: 'POP', options },
    app.rows(),
  );
  assert.equal(app.root.scrollTop, 1_850);
  app.unmount();
});

test('an explicit list-return PUSH restores its originating entry and saves the new history entry', () => {
  const app = harness();
  const options = listOptions();
  app.mount({ key: 'list-origin', pathname: '/markets', options }, app.rows());
  app.scroll(2_400);
  app.mount(
    { key: 'detail-entry', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  const returned = listOptions({ restoreEntryKey: 'list-origin' });
  app.mount({ key: 'list-return', pathname: '/markets', options: returned }, app.rows());
  assert.equal(app.root.scrollTop, 2_400);
  assert.equal(
    app.snapshot('list-return', options)?.scrollTop,
    2_400,
    'a quick subsequent navigation must not lose the newly restored history entry',
  );
  app.mount(
    { key: 'next-detail', pathname: '/markets/ETH', options: detailOptions('ETH') },
    app.detail(),
  );
  app.mount(
    {
      key: 'list-return',
      pathname: '/markets',
      navigationType: 'POP',
      options: returned,
    },
    app.rows(),
  );
  assert.equal(app.root.scrollTop, 2_400);
  app.finishRestoreWindow();
  assert.equal(app.snapshot('list-return', options)?.scrollTop, 2_400);
  app.scroll(2_700);
  assert.equal(app.snapshot('list-return', options)?.scrollTop, 2_700);
  assert.equal(app.snapshot('list-origin', options)?.scrollTop, 2_400);
  app.unmount();
});

test('market detail query PUSH preserves scroll but a different symbol resets to the top', () => {
  const app = harness();
  app.root.scrollTop = 1_100;
  const options = detailOptions();
  app.mount(
    { key: 'detail-first', pathname: '/markets/BTC', search: '?unit=30m', options },
    app.detail(),
  );
  assert.equal(
    app.root.scrollTop,
    0,
    'opting in does not preserve inherited scroll on the first detail mount',
  );
  app.scroll(850);
  app.update({
    key: 'detail-query',
    pathname: '/markets/BTC',
    search: '?unit=1h',
    options,
  });
  assert.equal(app.root.scrollTop, 850);
  app.update({
    key: 'detail-eth',
    pathname: '/markets/ETH',
    search: '?unit=1h',
    options: detailOptions('ETH'),
  });
  assert.equal(app.root.scrollTop, 0);
  app.unmount();
});

test('default list hooks still reset on query PUSH and same-entry query-key changes', () => {
  const app = harness();
  const options: Options = {
    queryKey: ['posts', 'detail', 'post'],
    scopeKey: 'anonymous',
    ready: true,
    itemCount: 1,
    viewKey: 'detail',
  };
  app.mount(
    { key: 'detail-first', pathname: '/posts/post', search: '?unit=30m', options },
    app.detail(),
  );
  app.scroll(850);
  app.update({
    key: 'detail-query',
    pathname: '/posts/post',
    search: '?unit=1h',
    options,
  });
  assert.equal(app.root.scrollTop, 0);
  app.scroll(550);
  app.update({
    key: 'detail-query',
    pathname: '/posts/post',
    search: '?unit=1h',
    options: { ...options, queryKey: ['posts', 'different-filter'] },
  });
  assert.equal(app.root.scrollTop, 0);
  app.unmount();
});

test('initial POP or an explicit return with no compatible snapshot starts at the top', () => {
  for (const navigationType of ['POP', 'PUSH'] as const) {
    const app = harness();
    app.root.scrollTop = 1_000;
    app.mount(
      {
        key: 'new-entry',
        pathname: '/markets',
        navigationType,
        options: listOptions({ restoreEntryKey: 'missing-entry' }),
      },
      app.rows(),
    );
    assert.equal(app.root.scrollTop, 0);
    app.unmount();
  }
});

test('explicit return snapshots remain isolated by query, view and viewer scope', () => {
  for (const changed of [
    { queryKey: ['markets', 'assets', { exchange: 'coinbase', quote: 'USD' }] },
    { viewKey: 'list' },
    { scopeKey: 'signed-in-viewer' },
  ]) {
    const app = harness();
    app.mount(
      { key: 'list-origin', pathname: '/markets', options: listOptions() },
      app.rows(),
    );
    app.scroll(1_800);
    app.mount(
      { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
      app.detail(),
    );
    app.mount(
      {
        key: 'list-return',
        pathname: '/markets',
        options: listOptions({ restoreEntryKey: 'list-origin', ...changed }),
      },
      app.rows(),
    );
    assert.equal(
      app.root.scrollTop,
      0,
      'a different list cannot reuse the old anchor or pixel offset',
    );
    app.unmount();
  }
});

test('delayed readiness and resize realign a restored list as enough content becomes available', () => {
  const app = harness();
  app.mount(
    { key: 'list-origin', pathname: '/markets', options: listOptions() },
    app.rows(),
  );
  app.scroll(1_800);
  app.mount(
    { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  app.root.scrollHeight = 900;
  const page = {
    key: 'list-origin',
    pathname: '/markets',
    navigationType: 'POP' as const,
    options: listOptions({ ready: false }),
  };
  const returnedList = new Content(app.root, app.rows().items.slice(0, 4));
  app.mount(page, returnedList);
  assert.equal(app.root.scrollTop, 0);
  assert.equal(app.observers.filter((observer) => observer.active).length, 0);
  app.update({ ...page, options: listOptions({ itemCount: 4 }) });
  assert.equal(
    app.root.scrollTop,
    300,
    'the initial restore is clamped by incomplete content',
  );
  returnedList.items.push(...app.rows().items.slice(4));
  app.root.scrollHeight = 10_000;
  const initialQueries = returnedList.queryCount;
  app.resize();
  app.resize();
  assert.equal(app.frames.size, 1, 'resize notifications share the restore frame');
  assert.equal(returnedList.queryCount, initialQueries);
  app.flushFrames();
  assert.equal(app.root.scrollTop, 1_800);
  assert.equal(returnedList.queryCount, initialQueries + 1);
  app.finishRestoreWindow();
  assert.equal(app.observers.filter((observer) => observer.active).length, 0);
  app.unmount();
});

test('saved POP restoration gates preloading before data readiness through the settle window', () => {
  const app = harness();
  app.mount(
    { key: 'list-origin', pathname: '/markets', options: listOptions() },
    app.rows(),
  );
  assert.equal(app.isRestoring(), false);
  app.scroll(1_800);
  app.mount(
    { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  const changes: boolean[] = [];
  const unsubscribe = app.subscribeRestoration(() => changes.push(app.isRestoring()));
  const page = {
    key: 'list-origin',
    pathname: '/markets',
    navigationType: 'POP' as const,
    options: listOptions({ ready: false }),
  };
  app.mount(page, app.rows());
  assert.equal(app.isRestoring(), true);
  assert.equal(app.timers.size, 0, 'settling starts after initial data is ready');
  assert.deepEqual(changes, [true]);

  app.update({ ...page, options: listOptions() });
  assert.equal(app.root.scrollTop, 1_800);
  assert.equal(app.isRestoring(), true);
  assert.equal(app.timers.size, 1);
  assert.deepEqual(changes, [true], 'starting restore work does not pulse the gate off');
  app.finishRestoreWindow();
  assert.equal(app.isRestoring(), false);
  assert.deepEqual(changes, [true, false]);
  app.unmount();
  assert.deepEqual(changes, [true, false]);
  unsubscribe();
});

test('user input before initial readiness cancels the pending preload gate and saved restore', () => {
  for (const input of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    const app = harness();
    app.mount(
      { key: 'list-origin', pathname: '/markets', options: listOptions() },
      app.rows(),
    );
    app.scroll(1_800);
    app.mount(
      { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
      app.detail(),
    );
    const page = {
      key: 'list-origin',
      pathname: '/markets',
      navigationType: 'POP' as const,
      options: listOptions({ ready: false }),
    };
    app.mount(page, app.rows());
    assert.equal(app.isRestoring(), true);
    if (input === 'keydown') app.document.emit(input);
    else app.root.emit(input);
    assert.equal(app.isRestoring(), false);
    app.update({ ...page, options: listOptions() });
    assert.equal(app.root.scrollTop, 0, 'readiness cannot resume a cancelled restore');
    assert.equal(app.timers.size, 0);
    app.unmount();
  }
});

test('user input cancels pending resize restoration and keeps the user-selected position', () => {
  for (const input of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    const app = harness();
    app.mount(
      { key: 'list-origin', pathname: '/markets', options: listOptions() },
      app.rows(),
    );
    app.scroll(1_800);
    app.mount(
      { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
      app.detail(),
    );
    app.root.scrollHeight = 900;
    const returnedList = app.rows();
    app.mount(
      {
        key: 'list-origin',
        pathname: '/markets',
        navigationType: 'POP',
        options: listOptions(),
      },
      returnedList,
    );
    assert.equal(app.root.scrollTop, 300);
    const beforeCancellation = returnedList.rectCount;
    if (input === 'keydown') app.document.emit(input);
    else app.root.emit(input);
    assert.equal(app.snapshot('list-origin', listOptions())?.scrollTop, 300);
    assert.equal(returnedList.rectCount, beforeCancellation + returnedList.items.length);
    assert.equal(app.frames.size, 0, 'cancellation consumes the queued restore frame');
    app.scroll(160);
    app.root.scrollHeight = 10_000;
    app.resize();
    app.flushFrames();
    app.finishRestoreWindow();
    assert.equal(app.root.scrollTop, 160);
    assert.equal(app.frames.size, 0);
    assert.equal(app.observers.filter((observer) => observer.active).length, 0);
    app.unmount();
  }
});

test('the virtualizer yields anchor correction until route restoration stops', () => {
  for (const exit of ['input', 'window', 'unmount'] as const) {
    const app = harness();
    const states: boolean[] = [];
    const options = listOptions({
      virtualizerRef: {
        current: {
          getItemOffset: () => null,
          setScrollRestorationActive: (active) => states.push(active),
        },
      },
    });
    app.mount({ key: 'list-origin', pathname: '/markets', options }, app.rows());
    app.scroll(1_850);
    app.mount(
      { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
      app.detail(),
    );
    app.mount(
      { key: 'list-origin', pathname: '/markets', navigationType: 'POP', options },
      app.rows(),
    );
    assert.equal(states.at(-1), true, 'the route restore owns anchor correction');
    assert.equal(app.isRestoring(), true);

    if (exit === 'input') app.root.emit('wheel');
    else if (exit === 'window') app.finishRestoreWindow();
    else app.unmount();
    assert.equal(states.at(-1), false, `ownership is released on ${exit}`);
    assert.equal(app.isRestoring(), false, `the preload gate is released on ${exit}`);
    if (exit !== 'unmount') app.unmount();
  }
});

test('an adapter replacement transfers active route restoration and releases the old adapter', () => {
  const app = harness();
  const oldStates: boolean[] = [];
  const newStates: boolean[] = [];
  const virtualizerRef = {
    current: {
      getItemOffset: () => null,
      setScrollRestorationActive: (active: boolean) => oldStates.push(active),
    },
  };
  const options = listOptions({ virtualizerRef });
  app.mount({ key: 'list-origin', pathname: '/markets', options }, app.rows());
  app.scroll(1_850);
  app.mount(
    { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  const page = {
    key: 'list-origin',
    pathname: '/markets',
    navigationType: 'POP' as const,
    options,
  };
  app.mount(page, app.rows());
  assert.equal(oldStates.at(-1), true);

  virtualizerRef.current = {
    getItemOffset: () => null,
    setScrollRestorationActive: (active: boolean) => newStates.push(active),
  };
  app.update({ ...page, options: { ...options, dataRevision: 'new-adapter' } });
  assert.equal(oldStates.at(-1), false);
  assert.equal(newStates.at(-1), true);
  app.finishRestoreWindow();
  assert.equal(newStates.at(-1), false);
  app.unmount();
});

test('same-count data refresh keeps the current anchor after items reorder', () => {
  const app = harness();
  const content = app.rows();
  const options = listOptions({ dataRevision: 'original-order' });
  const page = { key: 'list-entry', pathname: '/markets', options };
  app.mount(page, content);
  app.scroll(1_850);
  assert.equal(app.snapshot(page.key, options)?.anchorId, 'asset-9');
  assert.equal(app.snapshot(page.key, options)?.anchorOffset, -50);

  content.items[9].offset = 2_200;
  content.items[11].offset = 1_800;
  const refreshed = { ...options, dataRevision: 'refreshed-order' };
  app.update({ ...page, options: refreshed });

  assert.equal(app.root.scrollTop, 2_250);
  assert.equal(app.snapshot(page.key, refreshed)?.anchorId, 'asset-9');
  assert.equal(app.snapshot(page.key, refreshed)?.anchorOffset, -50);
  assert.equal(app.observers.filter((observer) => observer.active).length, 0);
  assert.equal(app.timers.size, 0, 'a data refresh does not restart route restoration');
  app.unmount();
});

test('append and prepend refreshes retain a pending scroll anchor and consume its queued capture', () => {
  for (const insertAtStart of [false, true]) {
    const app = harness();
    const content = app.rows();
    const options = listOptions({ dataRevision: 'original-order' });
    const page = { key: 'list-entry', pathname: '/markets', options };
    app.mount(page, content);
    app.scroll(1_850);
    assert.equal(app.frames.size, 1);

    const newItem = { id: 'new-item', offset: 8_000, height: 200 };
    if (insertAtStart) {
      for (const item of content.items) item.offset += 200;
      newItem.offset = 0;
      content.items.unshift(newItem);
    } else {
      content.items.push(newItem);
    }
    app.update({
      ...page,
      options: { ...options, itemCount: 41, dataRevision: 'refreshed-order' },
    });
    assert.equal(app.root.scrollTop, insertAtStart ? 2_050 : 1_850);
    assert.equal(app.snapshot(page.key, options)?.anchorId, 'asset-9');
    assert.equal(app.snapshot(page.key, options)?.anchorOffset, -50);
    assert.equal(app.frames.size, 0);
    const capturedRects = content.rectCount;
    app.flushFrames();
    assert.equal(content.rectCount, capturedRects, 'the refresh already captured layout');
    app.unmount();
  }
});

test('unchanged data revision does not reset or realign a list on an unrelated render', () => {
  const app = harness();
  const content = app.rows();
  const options = listOptions({ dataRevision: 'same-order' });
  const page = { key: 'list-entry', pathname: '/markets', options };
  app.mount(page, content);
  app.scroll(1_800);
  content.items[9].offset = 2_200;

  app.update({ ...page, options: { ...options } });
  assert.equal(app.root.scrollTop, 1_800);
  app.unmount();
});

test('same-count refresh falls back to the saved pixel position when the anchor disappears', () => {
  const app = harness();
  const content = app.rows();
  const options = listOptions({ dataRevision: 'original-order' });
  const page = { key: 'list-entry', pathname: '/markets', options };
  app.mount(page, content);
  app.scroll(1_850);
  content.items[9].id = 'replacement-post';

  app.update({ ...page, options: { ...options, dataRevision: 'replacement-order' } });
  assert.equal(app.root.scrollTop, 1_850);
  assert.equal(app.snapshot(page.key, options)?.anchorId, 'replacement-post');
  app.unmount();
});

test('same-count refresh uses the virtual offset for an unmounted anchor', () => {
  const app = harness();
  const content = app.rows();
  let anchorOffset = 1_800;
  const options = listOptions({
    dataRevision: 'original-order',
    virtualizerRef: {
      current: { getItemOffset: (id) => (id === 'asset-9' ? anchorOffset : null) },
    },
  });
  const page = { key: 'list-entry', pathname: '/markets', options };
  app.mount(page, content);
  app.scroll(1_850);
  content.items[9].id = 'replacement-post';
  anchorOffset = 2_200;

  app.update({ ...page, options: { ...options, dataRevision: 'refreshed-order' } });
  assert.equal(app.root.scrollTop, 2_250);
  app.unmount();
});

test('data revision changes keep the original anchor throughout the POP restoration window', () => {
  const app = harness();
  const options = listOptions({ dataRevision: 'original-order' });
  app.mount({ key: 'list-origin', pathname: '/markets', options }, app.rows());
  app.scroll(1_850);
  app.mount(
    { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  const content = app.rows();
  const page = {
    key: 'list-origin',
    pathname: '/markets',
    navigationType: 'POP' as const,
    options,
  };
  app.mount(page, content);
  content.items[9].offset = 2_200;
  content.items[11].offset = 1_800;
  app.update({ ...page, options: { ...options, dataRevision: 'refreshed-order' } });
  app.flushFrames();
  assert.equal(app.root.scrollTop, 2_250);
  assert.equal(app.timers.size, 1, 'the existing restoration window is not restarted');
  app.finishRestoreWindow();
  assert.equal(app.snapshot(page.key, options)?.anchorId, 'asset-9');
  app.unmount();
});

test('a refresh after user input retains the new current anchor instead of resuming an old restore', () => {
  const app = harness();
  const options = listOptions({ dataRevision: 'original-order' });
  app.mount({ key: 'list-origin', pathname: '/markets', options }, app.rows());
  app.scroll(1_800);
  app.mount(
    { key: 'detail', pathname: '/markets/BTC', options: detailOptions() },
    app.detail(),
  );
  const content = app.rows();
  const page = {
    key: 'list-origin',
    pathname: '/markets',
    navigationType: 'POP' as const,
    options,
  };
  app.mount(page, content);
  app.root.emit('wheel');
  app.scroll(2_650);
  content.items[13].offset = 3_000;
  content.items[15].offset = 2_600;
  app.update({ ...page, options: { ...options, dataRevision: 'refreshed-order' } });
  app.resize();
  app.flushFrames();
  app.finishRestoreWindow();
  assert.equal(app.root.scrollTop, 3_050);
  assert.equal(app.snapshot(page.key, options)?.anchorId, 'asset-13');
  assert.equal(app.observers.filter((observer) => observer.active).length, 0);
  app.unmount();
});
