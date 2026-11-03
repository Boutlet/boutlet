import assert from 'node:assert/strict';
import { test } from 'node:test';

import { observeTickerWidth } from './ticker-width';

test('uses each card width, shares one observer, and notifies only at the layout boundary', () => {
  const records: {
    callback: ResizeObserverCallback;
    targets: Set<Element>;
    disconnected: boolean;
  }[] = [];
  const browser = {
    innerWidth: 1440,
    removeEventListener() {},
    ResizeObserver: class {
      record: (typeof records)[number];
      constructor(callback: ResizeObserverCallback) {
        this.record = { callback, targets: new Set(), disconnected: false };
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
  const target = (width: number) =>
    ({ clientWidth: width, ownerDocument: { defaultView: browser } }) as HTMLElement;
  const narrow = target(320),
    wide = target(800);
  const changes: boolean[] = [],
    wideChanges: boolean[] = [];
  const stopNarrow = observeTickerWidth(narrow, (value) => changes.push(value));
  const stopWide = observeTickerWidth(wide, (value) => wideChanges.push(value));
  assert.equal(records.length, 1);
  assert.deepEqual(changes, [false]);
  assert.deepEqual(wideChanges, [true]);
  const resize = (width: number) =>
    records[0].callback(
      [{ target: narrow, contentRect: { width } } as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  resize(519);
  resize(520);
  resize(800);
  resize(400);
  assert.deepEqual(changes, [false, true, false]);
  stopNarrow();
  assert.equal(records[0].targets.has(narrow), false);
  assert.equal(records[0].disconnected, false);
  stopWide();
  assert.equal(records[0].disconnected, true);
});
