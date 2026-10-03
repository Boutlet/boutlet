import assert from 'node:assert/strict';
import test from 'node:test';

import { getXPostHeightCache, type XPostHeightIdentity } from './x-post-height-cache';
import {
  observeXPostLayout,
  setXFrameInteractive,
  type XPostLayout,
} from './x-post-layout';

const identity: XPostHeightIdentity = {
  statusId: '20',
  language: 'ko',
  theme: 'dark',
  conversation: 'none',
};
class Box {
  width = 550;
  height = 0;
  scrollHeight = 0;
  tagName = 'IFRAME';
  attributes = new Map<string, string>();
  getBoundingClientRect() {
    return { width: this.width, height: this.height };
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
}
function fixture(cachedHeight?: number) {
  const target = new Box();
  const viewport = new Box();
  viewport.height = 400;
  const frame = new Box();
  let resize: (() => void) | undefined;
  let resizeDisconnects = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  const listeners = new Set<() => void>();
  const browser = {
    ResizeObserver: class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {
        resizeDisconnects++;
      }
    },
    requestAnimationFrame(callback: FrameRequestCallback) {
      callbacks.set(++nextId, callback);
      return nextId;
    },
    cancelAnimationFrame(id: number) {
      callbacks.delete(id);
    },
    getComputedStyle() {
      return { getPropertyValue: () => '400px' };
    },
    addEventListener(_event: string, callback: () => void) {
      listeners.add(callback);
    },
    removeEventListener(_event: string, callback: () => void) {
      listeners.delete(callback);
    },
  } as unknown as Window;
  if (cachedHeight) getXPostHeightCache(browser).set(identity, 550, cachedHeight);
  const layouts: XPostLayout[] = [];
  const observer = observeXPostLayout(
    target as unknown as HTMLElement,
    viewport as unknown as HTMLElement,
    identity,
    (layout) => layouts.push(layout),
    browser,
  );
  return {
    target,
    viewport,
    frame,
    browser,
    layouts,
    observer,
    resize: () => resize!(),
    flush() {
      const pending = [...callbacks.values()];
      callbacks.clear();
      pending.forEach((callback) => callback(0));
    },
    get pendingFrames() {
      return callbacks.size;
    },
    get resizeDisconnects() {
      return resizeDisconnects;
    },
    get listeners() {
      return listeners.size;
    },
  };
}

test('reserves cached full height before factory readiness and measures natural content despite preview clipping', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  const cache = getXPostHeightCache(f.browser);
  cache.set(identity, 550, 850);
  f.resize();
  f.flush();
  assert.equal(f.layouts.at(-1)?.reservedHeight, 850);
  assert.equal(f.layouts.at(-1)?.naturalHeight, undefined);
  f.frame.height = 900;
  f.target.height = 920;
  f.target.scrollHeight = 920;
  f.observer.ready(f.frame as unknown as HTMLElement);
  assert.equal(f.layouts.at(-1)?.naturalHeight, 920);
  assert.equal(f.layouts.at(-1)?.previewHeight, 400);
  context.mock.timers.tick(150);
  assert.equal(cache.get(identity, 550), 920);
  f.observer.dispose();
});
test('coalesces media resizes, never caches transient tiny frames and cleans pending work on unmount', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  f.frame.height = 1;
  f.observer.ready(f.frame as unknown as HTMLElement);
  context.mock.timers.tick(150);
  assert.equal(getXPostHeightCache(f.browser).get(identity, 550), undefined);
  f.frame.height = 1000;
  f.target.height = 1000;
  f.target.scrollHeight = 1000;
  f.resize();
  f.resize();
  f.resize();
  assert.equal(f.pendingFrames, 1);
  f.flush();
  context.mock.timers.tick(150);
  assert.equal(getXPostHeightCache(f.browser).get(identity, 550), 1000);
  f.resize();
  f.observer.dispose();
  assert.equal(f.pendingFrames, 0);
  assert.equal(f.resizeDisconnects, 1);
  assert.equal(f.listeners, 0);
  const count = f.layouts.length;
  f.resize();
  f.flush();
  assert.equal(f.layouts.length, count);
});
test('a responsive target does not poison the new width cache while the SDK frame has its old width', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  f.frame.height = 900;
  f.target.height = 900;
  f.target.scrollHeight = 900;
  f.observer.ready(f.frame as unknown as HTMLElement);
  context.mock.timers.tick(150);
  f.target.width = 400;
  f.resize();
  f.flush();
  context.mock.timers.tick(150);
  const cache = getXPostHeightCache(f.browser);
  assert.equal(cache.get(identity, 400), undefined);
  f.frame.width = 400;
  f.frame.height = 1200;
  f.target.height = 1200;
  f.target.scrollHeight = 1200;
  f.resize();
  f.flush();
  context.mock.timers.tick(150);
  assert.equal(cache.get(identity, 400), 1200);
  assert.equal(cache.get(identity, 550), 900);
  f.observer.dispose();
});
test('restores provider tabindex exactly when a clipped preview becomes interactive again', () => {
  for (const original of [null, '0', '2']) {
    const frame = new Box();
    if (original !== null) frame.setAttribute('tabindex', original);
    const restore = setXFrameInteractive(frame as unknown as HTMLIFrameElement, false);
    assert.equal(frame.getAttribute('tabindex'), '-1');
    restore();
    assert.equal(frame.getAttribute('tabindex'), original);
  }
});
