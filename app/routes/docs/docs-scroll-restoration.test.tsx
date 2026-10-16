/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

type Page = {
  key: string;
  pathname: string;
  search: string;
  hash: string;
  navigationType: 'POP' | 'PUSH' | 'REPLACE';
};
type Effect = {
  setup: () => void | (() => void);
  deps: readonly unknown[];
  cleanup?: () => void;
};
type ScrollCall = { top: number; behavior: string };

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
  listenerCount() {
    return [...this.listeners.values()].reduce(
      (total, entries) => total + entries.size,
      0,
    );
  }
}

function page(overrides: Partial<Page> = {}): Page {
  return {
    key: 'initial',
    pathname: '/docs/ko/overview',
    search: '',
    hash: '',
    navigationType: 'PUSH',
    ...overrides,
  };
}

function storageKey(location: Page) {
  return `boutlet:docs-scroll:${location.key}:${location.pathname}${location.search}${location.hash}`;
}

/** Run the actual hook with persistent refs and React-like effect commits. */
function harness() {
  const root = Object.assign(new Surface(), {
    scrollTop: 0,
    scrollHeight: 4000,
    clientHeight: 600,
    contains: (element: unknown) => inside.has(element),
    scrollTo: ({ top, behavior }: ScrollCall) => {
      scrollCalls.push({ top, behavior });
      root.scrollTop = top;
    },
  });
  const inside = new Set<unknown>();
  const elements = new Map<string, unknown>([['root', root]]);
  const scrollCalls: ScrollCall[] = [];
  const anchorCalls: { root: unknown; anchor: unknown; behavior: string }[] = [];
  const storage = new Map<string, string>();
  const frames = new Map<number, () => void>();
  const refs: { current: unknown }[] = [];
  const layouts: Effect[] = [];
  const effects: Effect[] = [];
  const pendingLayouts: number[] = [];
  const pendingEffects: number[] = [];
  const window = Object.assign(new Surface(), {
    history: { scrollRestoration: 'auto' },
  });
  let currentPage = page();
  let refIndex = 0;
  let layoutIndex = 0;
  let effectIndex = 0;
  let frameId = 0;
  let storageBlocked = false;

  const registerEffect = (
    list: Effect[],
    pending: number[],
    index: number,
    setup: Effect['setup'],
    deps: Effect['deps'],
  ) => {
    const previous = list[index];
    if (
      !previous ||
      deps.length !== previous.deps.length ||
      deps.some((value, i) => !Object.is(value, previous.deps[i]))
    ) {
      list[index] = { setup, deps, cleanup: previous?.cleanup };
      pending.push(index);
    }
  };
  const commitEffects = (list: Effect[], pending: number[]) => {
    for (const index of pending) list[index].cleanup?.();
    for (const index of pending) list[index].cleanup = list[index].setup() || undefined;
  };
  const exports = {} as { useDocsScrollRestoration: () => void };
  const source = ts.transpileModule(
    readFileSync(
      new URL('./components/use-docs-scroll-restoration.ts', import.meta.url),
      'utf8',
    ),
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
      if (id === 'react')
        return {
          useRef: (initial: unknown) => {
            const index = refIndex++;
            if (!(index in refs)) refs[index] = { current: initial };
            return refs[index];
          },
          useLayoutEffect: (setup: Effect['setup'], deps: Effect['deps']) =>
            registerEffect(layouts, pendingLayouts, layoutIndex++, setup, deps),
          useEffect: (setup: Effect['setup'], deps: Effect['deps']) =>
            registerEffect(effects, pendingEffects, effectIndex++, setup, deps),
        };
      if (id === 'react-router')
        return {
          useLocation: () => ({ ...currentPage }),
          useNavigationType: () => currentPage.navigationType,
        };
      if (id === './docs-scroll')
        return {
          scrollDocsToAnchor: (
            scrollRoot: unknown,
            anchor: unknown,
            behavior: string,
          ) => {
            anchorCalls.push({ root: scrollRoot, anchor, behavior });
          },
        };
      throw new Error(`Unexpected import ${id}`);
    },
    document: { getElementById: (id: string) => elements.get(id) ?? null },
    window,
    sessionStorage: {
      getItem: (key: string) => {
        if (storageBlocked) throw new Error('Storage unavailable');
        return storage.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (storageBlocked) throw new Error('Storage unavailable');
        storage.set(key, value);
      },
    },
    requestAnimationFrame: (callback: () => void) => {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
  });
  return {
    root,
    window,
    storage,
    frames,
    scrollCalls,
    anchorCalls,
    target(id: string, inRoot = true) {
      const element = { id };
      elements.set(id, element);
      if (inRoot) inside.add(element);
      return element;
    },
    render(next: Page) {
      currentPage = next;
      refIndex = layoutIndex = effectIndex = 0;
      pendingLayouts.length = pendingEffects.length = 0;
      exports.useDocsScrollRestoration();
      commitEffects(layouts, pendingLayouts);
      commitEffects(effects, pendingEffects);
    },
    flushFrames() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback();
    },
    blockStorage() {
      storageBlocked = true;
    },
    unmount() {
      for (const effect of layouts) effect.cleanup?.();
      for (const effect of effects) effect.cleanup?.();
    },
  };
}

test('a new TOC PUSH ignores stale stored positions and smoothly scrolls the current document', () => {
  const app = harness();
  app.render(page());
  app.flushFrames();
  const anchor = app.target('participation');
  const next = page({ key: 'toc-click', hash: '#participation' });
  app.storage.set(storageKey(next), '1700');
  app.root.scrollTop = 350;
  app.root.emit('scroll');
  app.render(next);
  app.flushFrames();

  assert.equal(app.anchorCalls.length, 1);
  assert.equal(app.anchorCalls[0].root, app.root);
  assert.equal(app.anchorCalls[0].anchor, anchor);
  assert.equal(app.anchorCalls[0].behavior, 'smooth');
  assert.deepEqual(app.scrollCalls, [
    { top: 0, behavior: 'instant' },
    { top: 350, behavior: 'instant' },
  ]);
  assert.equal(app.storage.get(storageKey(page())), '350');
  app.unmount();
});

test('clicking the same hash again using a replacement entry still triggers smooth movement', () => {
  const app = harness();
  app.target('terms');
  app.render(page({ hash: '#terms' }));
  app.flushFrames();
  app.render(page({ key: 'same-anchor', hash: '#terms', navigationType: 'REPLACE' }));
  app.flushFrames();

  assert.deepEqual(
    app.anchorCalls.map(({ behavior }) => behavior),
    ['instant', 'smooth'],
  );
  assert.equal(app.window.history.scrollRestoration, 'manual');
  app.unmount();
  assert.equal(app.window.history.scrollRestoration, 'auto');
});

test('POP restores a valid saved root position ahead of its fragment target', () => {
  const app = harness();
  app.target('rewards');
  app.render(page());
  app.flushFrames();
  const previous = page({
    key: 'back-entry',
    search: '?from=en',
    hash: '#rewards',
    navigationType: 'POP',
  });
  app.storage.set(storageKey(previous), '825');
  app.render(previous);
  app.flushFrames();

  assert.deepEqual(app.scrollCalls.at(-1), { top: 825, behavior: 'instant' });
  assert.equal(app.anchorCalls.length, 0);
  app.unmount();
});

test('initial fragments and a different document use instant anchor alignment', () => {
  const app = harness();
  const anchor = app.target('参加');
  app.render(page({ hash: '#%E5%8F%82%E5%8A%A0', navigationType: 'POP' }));
  app.flushFrames();
  app.render(
    page({
      key: 'another-document',
      pathname: '/docs/ko/guides/posts',
      hash: '#%E5%8F%82%E5%8A%A0',
    }),
  );
  app.flushFrames();

  assert.equal(app.anchorCalls.length, 2);
  assert.equal(app.anchorCalls[0].anchor, anchor);
  assert.deepEqual(
    app.anchorCalls.map(({ behavior }) => behavior),
    ['instant', 'instant'],
  );
  app.unmount();
});

test('malformed fragments, missing targets and targets outside the root safely fall back to the top', () => {
  for (const hash of ['#%E0%A4%A', '#missing', '#outside']) {
    const app = harness();
    app.target('outside', false);
    assert.doesNotThrow(() => {
      app.render(page({ hash }));
      app.flushFrames();
    });
    assert.equal(app.anchorCalls.length, 0);
    assert.deepEqual(app.scrollCalls, [{ top: 0, behavior: 'instant' }]);
    app.unmount();
  }
});

test('invalid saved values are ignored while a saved zero is restored', () => {
  for (const [saved, expectedAnchor] of [
    ['NaN', true],
    ['Infinity', true],
    ['-1', true],
    ['0', false],
  ] as const) {
    const app = harness();
    app.target('terms');
    const location = page({ hash: '#terms', navigationType: 'POP' });
    app.storage.set(storageKey(location), saved);
    app.render(location);
    app.flushFrames();
    assert.equal(app.anchorCalls.length, expectedAnchor ? 1 : 0);
    if (!expectedAnchor)
      assert.deepEqual(app.scrollCalls, [{ top: 0, behavior: 'instant' }]);
    app.unmount();
  }
});

test('scroll and pagehide save this entry, and cleanup saves and stops root animation while storage restrictions stay safe', () => {
  const app = harness();
  const initial = page();
  app.render(initial);
  assert.equal(app.frames.size, 1);
  app.flushFrames();
  app.root.scrollTop = 120;
  app.root.emit('scroll');
  assert.equal(app.storage.get(storageKey(initial)), '120');
  app.root.scrollTop = 240;
  app.window.emit('pagehide');
  assert.equal(app.storage.get(storageKey(initial)), '240');
  app.root.scrollTop = 360;
  app.root.emit('scroll');
  app.unmount();
  assert.equal(app.storage.get(storageKey(initial)), '360');
  assert.deepEqual(app.scrollCalls.at(-1), { top: 360, behavior: 'instant' });
  assert.equal(app.frames.size, 0);
  assert.equal(app.root.listenerCount(), 0);
  assert.equal(app.window.listenerCount(), 0);
  assert.equal(app.window.history.scrollRestoration, 'auto');

  const blocked = harness();
  blocked.blockStorage();
  assert.doesNotThrow(() => {
    blocked.render(page({ navigationType: 'POP' }));
    blocked.flushFrames();
    blocked.root.emit('scroll');
    blocked.window.emit('pagehide');
    blocked.unmount();
  });
});

test('canceling pending restoration preserves its saved POP snapshot before initialization', () => {
  const app = harness();
  const previous = page({
    key: 'saved-pop',
    hash: '#rewards',
    navigationType: 'POP',
  });
  app.target('rewards');
  app.storage.set(storageKey(previous), '825');
  app.root.scrollTop = 17;
  app.render(previous);
  assert.equal(app.frames.size, 1);

  app.root.emit('scroll');
  app.window.emit('pagehide');
  assert.equal(app.storage.get(storageKey(previous)), '825');
  app.unmount();

  assert.equal(app.storage.get(storageKey(previous)), '825');
  assert.equal(app.frames.size, 0);
  assert.equal(app.scrollCalls.length, 0);
  assert.equal(app.anchorCalls.length, 0);
  assert.equal(app.root.listenerCount(), 0);
  assert.equal(app.window.listenerCount(), 0);
  assert.equal(app.window.history.scrollRestoration, 'auto');
  app.flushFrames();
  assert.equal(app.scrollCalls.length, 0);
  assert.equal(app.anchorCalls.length, 0);
});

test('replacing a long document with short search results preserves its last observed position for POP', () => {
  const app = harness();
  const document = page();
  app.render(document);
  app.flushFrames();
  app.root.scrollTop = 1200;
  app.root.emit('scroll');
  assert.equal(app.storage.get(storageKey(document)), '1200');

  // React has committed the short result DOM before the previous layout cleanup.
  app.root.scrollHeight = app.root.clientHeight;
  app.root.scrollTop = 0;
  app.render(
    page({
      key: 'search-results',
      pathname: '/docs/ko/search',
      search: '?q=Signal',
    }),
  );
  app.flushFrames();
  assert.equal(app.storage.get(storageKey(document)), '1200');

  app.root.scrollHeight = 4000;
  app.render(page({ navigationType: 'POP' }));
  app.flushFrames();
  assert.deepEqual(app.scrollCalls.at(-1), { top: 1200, behavior: 'instant' });
  assert.equal(app.root.scrollTop, 1200);
  app.unmount();
});
