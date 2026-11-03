import assert from 'node:assert/strict';
import { test } from 'node:test';

import { observeTickerProximity } from './ticker-proximity';

function fixture() {
  const records: {
    callback: IntersectionObserverCallback;
    options: IntersectionObserverInit;
    targets: Set<Element>;
    disconnected: boolean;
  }[] = [];
  let resized = () => {};
  const browser = {
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {},
    getComputedStyle: () => ({ overflowY: 'visible' }),
    ResizeObserver: class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
    IntersectionObserver: class {
      record: (typeof records)[number];
      constructor(
        callback: IntersectionObserverCallback,
        options: IntersectionObserverInit,
      ) {
        this.record = { callback, options, targets: new Set(), disconnected: false };
        records.push(this.record);
      }
      observe(target: Element) {
        this.record.targets.add(target);
      }
      unobserve(target: Element) {
        this.record.targets.delete(target);
      }
      disconnect() {
        this.record.disconnected = true;
      }
    },
  } as unknown as Window;
  const root = { id: 'root', clientHeight: 600, parentElement: null } as HTMLElement;
  const target = () =>
    ({ ownerDocument: { defaultView: browser }, parentElement: root }) as HTMLElement;
  const emit = (element: HTMLElement, margin: number, isIntersecting: boolean) => {
    records
      .filter(
        (r) =>
          !r.disconnected &&
          r.targets.has(element) &&
          r.options.rootMargin === `${margin}px 0px`,
      )
      .forEach((r) =>
        r.callback(
          [{ target: element, isIntersecting } as unknown as IntersectionObserverEntry],
          {} as IntersectionObserver,
        ),
      );
  };
  return { records, root, target, emit, resize: () => resized() };
}
test('preloads one scrollport ahead with pooled observers, and stops visibility polling outside viewport', () => {
  const fixtureApi = fixture();
  const a = fixtureApi.target(),
    b = fixtureApi.target();
  const changes: unknown[] = [];
  const stopA = observeTickerProximity(a, (state) => changes.push(state));
  const stopB = observeTickerProximity(b, () => {});
  assert.equal(fixtureApi.records.length, 2);
  assert.equal(fixtureApi.records[0].options.root, fixtureApi.root);
  fixtureApi.emit(a, 600, true);
  assert.deepEqual(changes.at(-1), { near: true, visible: false });
  fixtureApi.emit(a, 0, true);
  assert.deepEqual(changes.at(-1), { near: true, visible: true });
  fixtureApi.emit(a, 0, false);
  assert.deepEqual(changes.at(-1), { near: true, visible: false });
  stopA();
  assert.equal(fixtureApi.records[0].targets.has(a), false);
  assert.equal(fixtureApi.records[0].disconnected, false);
  stopB();
  assert.ok(fixtureApi.records.every((record) => record.disconnected));
});
test('rebuilds the margin after scrollport resize and discards stale observer callbacks', () => {
  const f = fixture();
  const target = f.target();
  const changes: unknown[] = [];
  const stop = observeTickerProximity(target, (state) => changes.push(state));
  Object.assign(f.root, { clientHeight: 400 });
  f.resize();
  assert.equal(f.records.length, 4);
  const count = changes.length;
  f.records[0].callback(
    [{ target, isIntersecting: true } as unknown as IntersectionObserverEntry],
    {} as IntersectionObserver,
  );
  assert.equal(changes.length, count);
  f.emit(target, 400, true);
  assert.deepEqual(changes.at(-1), { near: true, visible: false });
  stop();
});
