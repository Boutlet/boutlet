import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';

import * as scrollState from '~/lib/native/mobile-bar-scroll';
import { isPostDetailPathname } from '~/lib/native/mobile-navigation';

class Surface {
  listeners = new Map<string, Set<(event: unknown) => void>>();
  addEventListener(name: string, listener: (event: unknown) => void) {
    const listeners = this.listeners.get(name) ?? new Set();
    listeners.add(listener);
    this.listeners.set(name, listeners);
  }
  removeEventListener(name: string, listener: (event: unknown) => void) {
    this.listeners.get(name)?.delete(listener);
  }
  emit(name: string, target: unknown = this) {
    for (const listener of this.listeners.get(name) ?? [])
      listener({ type: name, target });
  }
}
class Element extends Surface {
  parentElement: Element | null = null;
  scrollTop = 0;
  scrollHeight = 3000;
  clientHeight = 600;
  overflowY = 'visible';
  children: Element[] = [];
}

function harness(scrollTop = 0, native = true) {
  const root = new Element();
  root.scrollTop = scrollTop;
  const content = new Element();
  content.parentElement = root;
  content.scrollHeight = content.clientHeight;
  root.children.push(content);
  const window = new Surface();
  const frames = new Map<number, () => void>();
  let frameId = 0;
  let effect: () => () => void;
  let cleanup: () => void;
  let observer: { callback: () => void; disconnected: boolean };
  const reference = { current: null };
  const messages: boolean[] = [];
  let overlayCount = 0;
  const overlaySubscribers = new Set<() => void>();
  const exports: Record<string, (key: string, pathname: string) => void> = {};
  const source = ts.transpileModule(
    readFileSync(
      new URL('./use-native-mobile-bar-visibility.ts', import.meta.url),
      'utf8',
    ),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === 'react')
        return {
          useRef: () => reference,
          useEffect: (next: typeof effect) => {
            effect = next;
          },
        };
      if (id === '~/lib/native/mobile-bar-scroll') return scrollState;
      if (id === '~/lib/native/mobile-bar-overlay')
        return {
          activeNativeMobileBarOverlayCount: () => overlayCount,
          subscribeNativeMobileBarOverlays: (listener: () => void) => {
            overlaySubscribers.add(listener);
            return () => overlaySubscribers.delete(listener);
          },
        };
      if (id === '~/lib/native/mobile-navigation')
        return {
          hasNativeMobileBarBridge: () => native,
          isPostDetailPathname,
          postMobileBarVisibility: (value: boolean) => messages.push(value),
          REQUEST_MOBILE_BAR_EVENT: 'request-bar',
        };
      if (id === '~/stores/use-root-scroll-store')
        return {
          useRootScrollStore: (selector: (value: { rootEl: Element }) => Element) =>
            selector({ rootEl: root }),
        };
      throw new Error(`Unexpected import ${id}`);
    },
    Element,
    KeyboardEvent: class {},
    getComputedStyle: (element: Element) => ({ overflowY: element.overflowY }),
    window,
    requestAnimationFrame: (callback: () => void) => {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    setTimeout,
    clearTimeout,
    ResizeObserver: class {
      constructor(callback: () => void) {
        observer = { callback, disconnected: false };
      }
      observe() {}
      disconnect() {
        observer.disconnected = true;
      }
    },
  });
  const mount = (key: string, pathname = '/') => {
    cleanup?.();
    exports.useNativeMobileBarVisibility(key, pathname);
    cleanup = effect();
  };
  const flush = () => {
    const pending = [...frames.values()];
    frames.clear();
    for (const frame of pending) frame();
  };
  const scroll = (top: number) => {
    root.scrollTop = top;
    root.emit('scroll');
  };
  return {
    root,
    content,
    window,
    frames,
    messages,
    mount,
    flush,
    scroll,
    resize: () => observer.callback(),
    cleanup: () => cleanup?.(),
    disconnected: () => observer.disconnected,
    lock: (count: number) => {
      overlayCount = count;
      for (const subscriber of overlaySubscribers) subscriber();
    },
    overlaySubscribers,
  };
}

test('root scroll is RAF-coalesced, restored positions stay shown and momentum keeps its direction', () => {
  const app = harness(700);
  app.mount('initial');
  try {
    assert.deepEqual(app.messages, [true]);
    app.scroll(1000);
    app.flush();
    assert.deepEqual(app.messages, [true]);
    app.root.emit('touchstart', app.content);
    app.root.emit('touchmove', app.content);
    app.scroll(1008);
    app.scroll(1016);
    assert.equal(app.frames.size, 1);
    app.flush();
    assert.deepEqual(app.messages, [true, false]);
    app.root.emit('touchend', app.content);
    app.scroll(1050);
    app.flush();
    app.scroll(1034);
    app.flush();
    assert.deepEqual(app.messages, [true, false, true]);
  } finally {
    app.cleanup();
  }
});

test('nested modal/list scrollers and tap-only gestures never hide the root bar', () => {
  const app = harness(500);
  app.mount('initial');
  try {
    const nested = new Element();
    nested.parentElement = app.content;
    nested.overflowY = 'auto';
    app.root.emit('wheel', nested);
    app.scroll(700);
    app.flush();
    app.root.emit('scroll', nested);
    app.flush();
    app.root.emit('touchstart', app.content);
    app.scroll(1000);
    app.flush();
    app.root.emit('touchend', app.content);
    assert.deepEqual(app.messages, [true]);
  } finally {
    app.cleanup();
  }
});

test('geometry changes rebase, route changes reset, readiness replays, and cleanup cancels work', () => {
  const app = harness(500);
  app.mount('initial');
  app.root.emit('wheel', app.content);
  app.scroll(516);
  app.flush();
  assert.deepEqual(app.messages, [true, false]);
  app.root.scrollTop = 300;
  app.resize();
  app.flush();
  assert.deepEqual(app.messages, [true, false]);
  app.window.emit('request-bar');
  assert.deepEqual(app.messages, [true, false, false]);
  app.mount('different-route');
  assert.deepEqual(app.messages, [true, false, false, true]);
  app.scroll(1000);
  app.flush();
  assert.equal(app.messages.length, 4);
  app.root.emit('touchstart', app.content);
  app.root.emit('touchmove', app.content);
  app.scroll(1016);
  assert.equal(app.frames.size, 1);
  app.cleanup();
  assert.equal(app.disconnected(), true);
  assert.equal(app.frames.size, 0);
  app.root.emit('scroll');
  app.window.emit('request-bar');
  assert.equal(app.frames.size, 0);
  assert.equal(app.messages.length, 4);
});

test('ordinary browsers do not attach native scroll tracking or readiness listeners', () => {
  const app = harness(500, false);
  app.mount('browser');
  assert.deepEqual(app.messages, []);
  assert.equal(app.root.listeners.size, 0);
  assert.equal(app.window.listeners.size, 0);
  assert.equal(app.frames.size, 0);
  app.cleanup();
});

test('post details stay hidden on initial mount, scrolling, resize and readiness replay', () => {
  const app = harness(500);
  app.mount('post-detail', '/posts/p123/ja');
  try {
    assert.deepEqual(app.messages, [false]);
    assert.equal(app.root.listeners.size, 0);
    app.root.emit('wheel', app.content);
    app.root.emit('touchstart', app.content);
    app.root.emit('touchmove', app.content);
    app.scroll(450);
    app.flush();
    app.scroll(0);
    app.flush();
    app.window.emit('resize');
    app.flush();
    assert.deepEqual(app.messages, [false]);
    assert.equal(app.frames.size, 0);
    app.window.emit('request-bar');
    assert.deepEqual(app.messages, [false, false]);
  } finally {
    app.cleanup();
  }
});

test('leaving detail for a regular or edit page restores the usual scroll policy', () => {
  const app = harness(500);
  app.mount('detail', '/posts/p123');
  assert.deepEqual(app.messages, [false]);
  app.mount('home', '/');
  assert.deepEqual(app.messages, [false, true]);
  app.root.emit('wheel', app.content);
  app.scroll(516);
  app.flush();
  assert.deepEqual(app.messages, [false, true, false]);
  app.mount('detail-again', '/posts/p123/en');
  app.window.emit('request-bar');
  assert.equal(app.messages.at(-1), false);
  app.mount('edit', '/posts/p123/edit');
  assert.equal(app.messages.at(-1), true);
  app.root.emit('wheel', app.content);
  app.scroll(532);
  app.flush();
  assert.equal(app.messages.at(-1), false);
  app.cleanup();
});

test('overlay leases freeze the previous scroll visibility and rebase after the last release', () => {
  const app = harness(500);
  app.mount('feed');
  try {
    app.root.emit('wheel', app.content);
    app.scroll(516);
    app.flush();
    assert.deepEqual(app.messages, [true, false]);
    app.lock(1);
    app.root.emit('wheel', app.content);
    app.scroll(100);
    app.flush();
    app.resize();
    app.flush();
    app.lock(2);
    app.lock(1);
    assert.deepEqual(app.messages, [true, false]);
    app.window.emit('request-bar');
    assert.deepEqual(app.messages, [true, false, false]);
    app.lock(0);
    assert.equal(app.messages.at(-1), false);
    app.root.emit('wheel', app.content);
    app.scroll(85);
    app.flush();
    assert.equal(app.messages.at(-1), false);
    app.scroll(84);
    app.flush();
    assert.equal(app.messages.at(-1), true);
  } finally {
    app.cleanup();
  }
  assert.equal(app.overlaySubscribers.size, 0);
});

test('acquiring an overlay cancels a queued scroll frame without replacing prior visibility', () => {
  const app = harness(500);
  app.mount('feed');
  try {
    app.root.emit('wheel', app.content);
    app.scroll(516);
    assert.equal(app.frames.size, 1);
    app.lock(1);
    assert.equal(app.frames.size, 0);
    app.flush();
    assert.deepEqual(app.messages, [true]);
    app.lock(0);
    app.root.emit('wheel', app.content);
    app.scroll(532);
    app.flush();
    assert.deepEqual(app.messages, [true, false]);
  } finally {
    app.cleanup();
  }
});
