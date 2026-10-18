import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type VirtualItem, Virtualizer } from '@tanstack/react-virtual';

import { MasonryScrollAnchor, scrollMasonryTo } from './scroll-policy';

const entry = (
  key: string,
  lane: number,
  index: number,
  start: number,
  size = 300,
): VirtualItem => ({ key, lane, index, start, size, end: start + size });

test('only earlier resizes in the visually first anchor lane compensate the viewport', () => {
  const anchor = new MasonryScrollAnchor();
  const items = [
    entry('retained', 0, 0, 0, 50),
    entry('left', 0, 3, 400),
    entry('middle', 1, 4, 350),
    entry('right', 2, 5, 420),
    entry('overscan', 1, 7, 900),
  ];
  assert.equal(
    anchor.shouldAdjust(entry('above-other-lane', 0, 0, 0), items, 500, 300),
    false,
  );
  assert.equal(
    anchor.shouldAdjust(entry('above-anchor', 1, 1, 0), items, 500, 300),
    true,
  );
  assert.equal(anchor.shouldAdjust(items[2], items, 500, 300), false);
  assert.equal(anchor.shouldAdjust(items[4], items, 500, 300), false);
});

test('own correction keeps the anchor across a resize batch; actual input and external scrolling reselect it', () => {
  const anchor = new MasonryScrollAnchor();
  const old = [entry('left', 0, 3, 317), entry('middle', 1, 4, 317)];
  assert.equal(anchor.shouldAdjust(entry('a', 0, 0, 0), old, 500, 600), true);
  anchor.expectScroll(600);
  anchor.onScroll(600);
  const next = [entry('left', 0, 3, 417), entry('middle', 1, 4, 317)];
  assert.equal(anchor.shouldAdjust(entry('b', 1, 1, 0), next, 600, 600), false);
  anchor.reset();
  assert.equal(anchor.shouldAdjust(entry('b', 1, 1, 0), next, 600, 600), true);
  anchor.onScroll(610);
  assert.equal(anchor.shouldAdjust(entry('b', 1, 1, 0), next, 610, 600), true);
});

test('anchor removal, own shrink, and rows outside the viewport never keep an obsolete key', () => {
  const anchor = new MasonryScrollAnchor();
  const old = [entry('left', 0, 3, 350), entry('middle', 1, 4, 400)];
  assert.equal(anchor.shouldAdjust(entry('a', 0, 0, 0), old, 500, 300), true);
  const next = [entry('left', 0, 3, 350, 100), entry('middle', 1, 4, 400)];
  assert.equal(anchor.shouldAdjust(entry('a', 0, 0, 0), next, 500, 300), false);
  assert.equal(anchor.shouldAdjust(entry('b', 1, 1, 0), next, 500, 300), true);
  assert.equal(anchor.shouldAdjust(entry('b', 1, 1, 0), [], 500, 300), false);
});

test('automatic corrections stay instant even when the scroll root has CSS smooth behavior', () => {
  const calls: ScrollToOptions[] = [];
  const element = {
    scrollTo(options?: ScrollToOptions | number, _y?: number) {
      if (typeof options === 'object') calls.push(options);
    },
  };
  scrollMasonryTo(element, 500, { adjustments: 100 });
  scrollMasonryTo(element, 500, { behavior: 'auto' });
  scrollMasonryTo(element, 500, { behavior: 'smooth' });
  assert.deepEqual(calls, [
    { top: 600, behavior: 'instant' },
    { top: 500, behavior: 'instant' },
    { top: 500, behavior: 'smooth' },
  ]);
  assert.doesNotThrow(() => scrollMasonryTo(null, 0, {}));
});

test('stable estimated lanes survive exact-estimate measurements, late growth and appended pages', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `item-${i}`);
  const writes: number[] = [];
  const v = new Virtualizer<HTMLElement, HTMLDivElement>({
    count: ids.length,
    getItemKey: (i) => ids[i],
    getScrollElement: () => null,
    estimateSize: () => 300,
    lanes: 3,
    laneAssignmentMode: 'estimate',
    gap: 16,
    initialOffset: 500,
    initialRect: { width: 1000, height: 600 },
    scrollToFn: (offset, { adjustments = 0 }) => writes.push(offset + adjustments),
    observeElementOffset: () => {},
    observeElementRect: () => {},
  });
  v.getTotalSize();
  const lanes = v.measurementsCache.map((item) => item.lane);
  v.resizeItem(3, 300);
  v.resizeItem(0, 700);
  v.getTotalSize();
  assert.deepEqual(
    v.measurementsCache.map((item) => item.lane),
    lanes,
  );
  const before = v.measurementsCache.map((item) => ({ ...item }));
  ids.push('append-1', 'append-2', 'append-3');
  v.setOptions({ ...v.options, count: ids.length });
  v.getTotalSize();
  assert.deepEqual(v.measurementsCache.slice(0, 30), before);
});

test('core compensation leaves the chosen lane still when another measured lane grows', () => {
  const anchor = new MasonryScrollAnchor();
  const writes: number[] = [];
  const v = new Virtualizer<HTMLElement, HTMLDivElement>({
    count: 30,
    getItemKey: (i) => `item-${i}`,
    getScrollElement: () => null,
    estimateSize: () => 300,
    lanes: 3,
    laneAssignmentMode: 'estimate',
    gap: 16,
    initialRect: { width: 1000, height: 600 },
    scrollToFn: (offset, { adjustments = 0 }) => {
      anchor.expectScroll(offset + adjustments);
      writes.push(offset + adjustments);
    },
    observeElementOffset: () => {},
    observeElementRect: () => {},
  });
  v.getTotalSize();
  for (let i = 0; i < 30; i++) {
    v.resizeItem(i, 301);
    v.getTotalSize();
  }
  v.scrollOffset = 500;
  v.shouldAdjustScrollPositionOnItemSizeChange = (item, _delta, instance) =>
    anchor.shouldAdjust(
      item,
      instance.getVirtualItems(),
      instance.scrollOffset ?? 0,
      600,
    );
  const before = v.measurementsCache[3].start - 500;
  v.resizeItem(1, 401);
  v.getTotalSize();
  assert.deepEqual(writes, []);
  assert.equal(v.measurementsCache[3].start - (v.scrollOffset ?? 0), before);
  v.resizeItem(0, 401);
  v.getTotalSize();
  assert.deepEqual(writes, [600]);
  assert.equal(v.measurementsCache[3].start - (v.scrollOffset ?? 0), before);
});
