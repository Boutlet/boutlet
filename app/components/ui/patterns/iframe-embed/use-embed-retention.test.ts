import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { EmbedProximity } from './embed-loading';
import { observeEmbedRetention } from './use-embed-retention';

class Surface {
  listeners = new Map<string, Set<EventListener>>();
  addEventListener(type: string, listener: EventListener) {
    const handlers = this.listeners.get(type) ?? new Set();
    handlers.add(listener);
    this.listeners.set(type, handlers);
  }
  removeEventListener(type: string, listener: EventListener) {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string) {
    for (const listener of [...(this.listeners.get(type) ?? [])])
      listener(new Event(type));
  }
  get listenerCount() {
    return [...this.listeners.values()].reduce((sum, handlers) => sum + handlers.size, 0);
  }
}
function harness(width = 1200) {
  const document = Object.assign(new Surface(), { activeElement: null as unknown });
  const timers = new Map<number, () => void>();
  let nextTimer = 0;
  const browser = Object.assign(new Surface(), {
    innerWidth: width,
    document,
    setTimeout(callback: () => void) {
      timers.set(++nextTimer, callback);
      return nextTimer;
    },
    clearTimeout(id: number) {
      timers.delete(id);
    },
  });
  const proximity = new Map<HTMLElement, (state: EmbedProximity) => void>();
  const observe = ((target: HTMLElement, listener: (state: EmbedProximity) => void) => {
    proximity.set(target, listener);
    listener({ warm: false, near: false, visible: false, distance: 10_000 });
    return () => {
      proximity.delete(target);
    };
  }) as typeof import('./embed-loading').observeEmbedProximity;
  const retained = new Set<number>();
  const stops: (() => void)[] = [];
  const targets: (Surface & {
    frame: object;
    ownerDocument: typeof document;
    contains: (node: unknown) => boolean;
  })[] = [];
  const add = () => {
    const index = targets.length;
    const frame = {};
    const target = Object.assign(new Surface(), {
      frame,
      ownerDocument: document,
      contains: (node: unknown) => node === frame,
    });
    targets.push(target);
    stops.push(
      observeEmbedRetention(
        target as unknown as HTMLElement,
        (value) => {
          if (value) retained.add(index);
          else retained.delete(index);
        },
        browser as unknown as Window,
        observe,
      ),
    );
    return index;
  };
  return {
    browser,
    document,
    proximity,
    retained,
    targets,
    add,
    near(index: number, near: boolean) {
      proximity.get(targets[index] as unknown as HTMLElement)?.({
        warm: near,
        near,
        visible: false,
        distance: near ? 200 : 10_000,
      });
    },
    timers() {
      const current = [...timers.values()];
      timers.clear();
      current.forEach((callback) => callback());
    },
    dispose() {
      stops.forEach((stop) => stop());
      assert.equal(browser.listenerCount, 0);
      assert.equal(document.listenerCount, 0);
      assert.equal(proximity.size, 0);
      assert.equal(timers.size, 0);
      targets.forEach((target) => assert.equal(target.listenerCount, 0));
    },
  };
}

test('active DOM viewers share one responsive far budget, with near widgets protected', () => {
  const app = harness();
  try {
    for (let index = 0; index < 10; index++) app.add();
    assert.deepEqual(
      [...app.retained].sort((a, b) => a - b),
      [4, 5, 6, 7, 8, 9],
    );
    app.near(0, true);
    app.near(1, true);
    assert.equal(app.retained.size, 8);
    app.browser.innerWidth = 390;
    app.browser.emit('resize');
    assert.deepEqual(
      [...app.retained].sort((a, b) => a - b),
      [0, 1, 7, 8, 9],
    );
    app.near(0, false);
    assert.equal(app.retained.size, 4);
  } finally {
    app.dispose();
  }
});

test('cross-origin iframe focus is protected on window blur and released when focus leaves', () => {
  const app = harness(390);
  try {
    for (let index = 0; index < 8; index++) app.add();
    assert.equal(app.retained.has(0), false);
    app.document.activeElement = app.targets[0].frame;
    app.browser.emit('blur');
    app.timers();
    assert.equal(app.retained.has(0), true);
    for (let index = 0; index < 5; index++) app.add();
    assert.equal(app.retained.has(0), true);
    app.document.activeElement = null;
    app.document.emit('focusin');
    for (let index = 0; index < 5; index++) app.add();
    assert.equal(app.retained.has(0), false);
    assert.equal(app.retained.size, 3);
  } finally {
    app.dispose();
  }
});

test('pointer interaction survives an offscreen transition and has a finite release grace', () => {
  const app = harness(390);
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  try {
    for (let index = 0; index < 8; index++) app.add();
    app.targets[0].emit('pointerdown');
    for (let index = 0; index < 5; index++) app.add();
    assert.equal(app.retained.has(0), true);
    app.browser.emit('pointerup');
    for (let index = 0; index < 5; index++) app.add();
    assert.equal(app.retained.has(0), true);
    now += 5_001;
    app.timers();
    for (let index = 0; index < 5; index++) app.add();
    assert.equal(app.retained.has(0), false);
  } finally {
    Date.now = originalNow;
    app.dispose();
  }
});

test('cleanup rejects late proximity callbacks and removes every timer/listener and pool registration', () => {
  const app = harness();
  app.add();
  const late = app.proximity.values().next().value!;
  app.targets[0].emit('pointerdown');
  app.browser.emit('pointerup');
  app.browser.emit('blur');
  app.dispose();
  late({ warm: true, near: true, visible: true, distance: 0 });
  assert.equal(app.retained.size, 0);
  const next = harness(390);
  try {
    next.add();
    assert.equal(next.retained.size, 1);
  } finally {
    next.dispose();
  }
});
