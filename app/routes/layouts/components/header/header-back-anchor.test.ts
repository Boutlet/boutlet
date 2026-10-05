import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { observeHeaderBackAnchor } from './header-back-anchor';

function fixture(
  t: TestContext,
  {
    bottom = 100,
    rootTop = 100,
    clientTop = 5,
    height = 40,
    intersectionSupported = true,
    resizeSupported = true,
  } = {},
) {
  const previousIntersection = Object.getOwnPropertyDescriptor(
    globalThis,
    'IntersectionObserver',
  );
  const previousResize = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
  let intersect: (() => void) | undefined;
  let resize: (() => void) | undefined;
  let intersectionDisconnects = 0;
  let resizeDisconnects = 0;
  const intersectionTargets: HTMLElement[] = [];
  const resizeTargets: HTMLElement[] = [];
  let intersectionOptions: IntersectionObserverInit | undefined;
  const changes: boolean[] = [];
  const root = Object.assign(new EventTarget(), {
    clientTop,
    getBoundingClientRect: () =>
      ({ top: rootTop, bottom: rootTop + 300, height: 300 }) as DOMRect,
  }) as unknown as HTMLElement;
  const anchor = {
    getBoundingClientRect: () => ({ top: bottom - height, bottom, height }) as DOMRect,
  } as HTMLElement;

  class Intersection {
    constructor(
      callback: IntersectionObserverCallback,
      options: IntersectionObserverInit,
    ) {
      intersectionOptions = options;
      // Entries can be non-intersecting both above and below; geometry determines the result.
      intersect = () => callback([], this as unknown as IntersectionObserver);
    }
    observe(element: HTMLElement) {
      intersectionTargets.push(element);
    }
    disconnect() {
      intersectionDisconnects++;
    }
  }
  class Resize {
    constructor(callback: ResizeObserverCallback) {
      resize = () => callback([], this as unknown as ResizeObserver);
    }
    observe(element: HTMLElement) {
      resizeTargets.push(element);
    }
    disconnect() {
      resizeDisconnects++;
    }
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    configurable: true,
    value: intersectionSupported ? Intersection : undefined,
  });
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: resizeSupported ? Resize : undefined,
  });
  t.after(() => {
    if (previousIntersection)
      Object.defineProperty(globalThis, 'IntersectionObserver', previousIntersection);
    else delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
    if (previousResize)
      Object.defineProperty(globalThis, 'ResizeObserver', previousResize);
    else delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
  });
  const added = t.mock.method(root, 'addEventListener');
  const removed = t.mock.method(root, 'removeEventListener');
  const stop = observeHeaderBackAnchor(root, anchor, (above) => changes.push(above));
  t.after(stop);
  return {
    root,
    anchor,
    changes,
    stop,
    added,
    removed,
    setBottom: (value: number) => (bottom = value),
    setRootTop: (value: number) => (rootTop = value),
    intersect: () => intersect?.(),
    resize: () => resize?.(),
    intersectionTargets,
    resizeTargets,
    get intersectionOptions() {
      return intersectionOptions;
    },
    get intersectionDisconnects() {
      return intersectionDisconnects;
    },
    get resizeDisconnects() {
      return resizeDisconnects;
    },
  };
}

test('measures immediately and distinguishes passed, partly visible and below-viewport anchors', (t) => {
  const f = fixture(t, { bottom: 104 });
  assert.deepEqual(f.changes, [true]);
  assert.deepEqual(f.intersectionOptions, { root: f.root, threshold: 0 });
  assert.deepEqual(f.intersectionTargets, [f.anchor]);
  assert.deepEqual(f.resizeTargets, [f.root, f.anchor]);
  assert.equal(
    f.added.mock.callCount(),
    0,
    'supported observers need no scroll listener',
  );
  f.setBottom(125);
  f.intersect();
  assert.deepEqual(f.changes, [true, false]);
  f.setBottom(600);
  f.intersect();
  assert.deepEqual(
    f.changes,
    [true, false],
    'a non-intersecting anchor below is not passed',
  );
  f.setBottom(105);
  f.intersect();
  assert.deepEqual(
    f.changes,
    [true, false, true],
    'root border contributes to the top edge',
  );
});

test('a zero-height mobile slot is measured against the scroll root rather than the window', (t) => {
  const f = fixture(t, { bottom: 105.5, height: 0 });
  assert.deepEqual(f.changes, [false]);
  f.setBottom(105);
  f.intersect();
  assert.deepEqual(f.changes, [false, true]);
  f.setBottom(106);
  f.intersect();
  assert.deepEqual(f.changes, [false, true, false]);
});

test('resize changes are measured and repeated notifications do not re-render consumers', (t) => {
  const f = fixture(t, { bottom: 120 });
  f.intersect();
  f.resize();
  assert.deepEqual(f.changes, [false]);
  f.setRootTop(120);
  f.resize();
  assert.deepEqual(f.changes, [false, true]);
  f.intersect();
  f.resize();
  assert.deepEqual(f.changes, [false, true]);
  f.setBottom(150);
  f.resize();
  assert.deepEqual(f.changes, [false, true, false]);
});

test('cleanup disconnects both observers once and ignores queued callbacks', (t) => {
  const f = fixture(t);
  f.stop();
  f.stop();
  assert.equal(f.intersectionDisconnects, 1);
  assert.equal(f.resizeDisconnects, 1);
  f.setBottom(600);
  f.intersect();
  f.resize();
  assert.deepEqual(f.changes, [true]);
});

test('without intersection observation, a passive root listener is removed on cleanup', (t) => {
  const f = fixture(t, { bottom: 120, intersectionSupported: false });
  assert.equal(f.added.mock.callCount(), 1);
  assert.deepEqual(f.added.mock.calls[0].arguments.slice(0, 1), ['scroll']);
  assert.deepEqual(f.added.mock.calls[0].arguments[2], { passive: true });
  f.setBottom(100);
  f.root.dispatchEvent(new Event('scroll'));
  assert.deepEqual(f.changes, [false, true]);
  f.stop();
  assert.equal(f.removed.mock.callCount(), 1);
  f.setBottom(600);
  f.root.dispatchEvent(new Event('scroll'));
  f.resize();
  assert.deepEqual(f.changes, [false, true]);
});

test('missing resize observation still permits immediate measurement and intersection updates', (t) => {
  const f = fixture(t, { bottom: 150, resizeSupported: false });
  assert.deepEqual(f.resizeTargets, []);
  assert.deepEqual(f.changes, [false]);
  f.setBottom(100);
  f.intersect();
  assert.deepEqual(f.changes, [false, true]);
});
