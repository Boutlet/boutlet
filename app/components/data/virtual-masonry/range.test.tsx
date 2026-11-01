/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Range, Virtualizer } from '@tanstack/react-virtual';

import { getMountedMasonryIndexes } from './range';

function retentionOptions(
  ids: readonly string[],
  retainedKeys: readonly string[] = [],
  focusedKey: string | null = null,
) {
  const indices = new Map(ids.map((key, index) => [key, index]));
  return {
    count: ids.length,
    getItemKey: (index: number) => ids[index],
    rangeExtractor: (range: Range) =>
      getMountedMasonryIndexes(range, indices, retainedKeys, focusedKey),
  };
}

function createVirtualizer(
  ids: readonly string[],
  options: Partial<Virtualizer<HTMLElement, HTMLDivElement>['options']> = {},
) {
  return new Virtualizer<HTMLElement, HTMLDivElement>({
    count: ids.length,
    getItemKey: (index) => ids[index],
    getScrollElement: () => null,
    estimateSize: () => 300,
    lanes: 3,
    laneAssignmentMode: 'measured',
    gap: 16,
    scrollMargin: 80,
    initialRect: { width: 1000, height: 600 },
    initialOffset: 2400,
    overscan: 1,
    scrollToFn: () => {},
    observeElementOffset: () => {},
    observeElementRect: () => {},
    ...options,
  });
}

const ids = Array.from({ length: 60 }, (_, index) => `post-${index}`);
const mountedKeys = (virtualizer: Virtualizer<HTMLElement, HTMLDivElement>) =>
  virtualizer.getVirtualItems().map((item) => item.key);
const mountedIndexes = (virtualizer: Virtualizer<HTMLElement, HTMLDivElement>) =>
  virtualizer.getVirtualItems().map((item) => item.index);

function assertRetainedKeys(
  virtualizer: Virtualizer<HTMLElement, HTMLDivElement>,
  currentIds: readonly string[],
  expectedRetainedKeys: readonly string[],
) {
  const ordinary = createVirtualizer(currentIds, { lanes: virtualizer.options.lanes });
  const ordinaryKeys = mountedKeys(ordinary);
  const expectedKeys = new Set([
    ...ordinaryKeys,
    ...expectedRetainedKeys.filter((key) => currentIds.includes(key)),
  ]);
  assert.deepEqual(
    mountedKeys(virtualizer),
    currentIds.filter((key) => expectedKeys.has(key)),
  );
}

describe('mounted masonry ranges with TanStack Virtual', () => {
  it('keeps offscreen embedded rows mounted while ordinary rows remain virtualized in list and masonry views', () => {
    for (const lanes of [1, 3]) {
      const ordinary = createVirtualizer(ids, { lanes });
      const retained = createVirtualizer(ids, {
        lanes,
        ...retentionOptions(ids, ['post-0', 'post-59']),
      });
      const ordinaryKeys = mountedKeys(ordinary);
      assert.ok(!ordinaryKeys.includes('post-0'));
      assert.ok(!ordinaryKeys.includes('post-59'));
      assert.ok(!ordinaryKeys.includes('post-5'));
      assertRetainedKeys(retained, ids, ['post-0', 'post-59']);
      assert.ok(!mountedKeys(retained).includes('post-5'));
      assert.equal(mountedKeys(retained).length, ordinaryKeys.length + 2);
      assert.ok(mountedKeys(retained).length < ids.length);
    }
  });

  it('merges multiple retained rows, visible rows and focus without duplicates in source order', () => {
    const retained = createVirtualizer(ids, {
      ...retentionOptions(
        ids,
        ['post-45', 'post-0', 'post-45', 'post-23', 'missing'],
        'post-10',
      ),
    });
    assertRetainedKeys(retained, ids, ['post-45', 'post-0', 'post-23', 'post-10']);
    const indexes = mountedIndexes(retained);
    assert.deepEqual(
      indexes,
      [...new Set(indexes)].sort((a, b) => a - b),
    );
    assert.equal(mountedKeys(retained).filter((key) => key === 'post-45').length, 1);
    retained.setOptions({
      ...retained.options,
      ...retentionOptions(ids, ['post-45', 'post-0', 'post-45'], 'post-45'),
    });
    assertRetainedKeys(retained, ids, ['post-45', 'post-0']);
    retained.setOptions({
      ...retained.options,
      ...retentionOptions(ids, ['post-45', 'post-0'], 'missing'),
    });
    assertRetainedKeys(retained, ids, ['post-45', 'post-0']);
  });

  it('tracks current keys after prepend, reorder and removal instead of retaining an obsolete row index', () => {
    for (const lanes of [1, 3]) {
      const retainedKeys = ['post-1'];
      const focusedKey = 'post-59';
      const retained = createVirtualizer(ids, {
        lanes,
        ...retentionOptions(ids, retainedKeys, focusedKey),
      });
      assertRetainedKeys(retained, ids, [...retainedKeys, focusedKey]);
      const prepended = ['new-0', 'new-1', 'new-2', 'new-3', ...ids];
      retained.setOptions({
        ...retained.options,
        ...retentionOptions(prepended, retainedKeys, focusedKey),
      });
      assertRetainedKeys(retained, prepended, [...retainedKeys, focusedKey]);
      assert.equal(
        retained.getVirtualItems().find((row) => row.key === 'post-1')?.index,
        5,
      );
      assert.ok(!mountedKeys(retained).includes('new-1'));

      const reordered = prepended.filter((key) => key !== 'post-1');
      reordered.splice(58, 0, 'post-1');
      retained.setOptions({
        ...retained.options,
        ...retentionOptions(reordered, retainedKeys, focusedKey),
      });
      assertRetainedKeys(retained, reordered, [...retainedKeys, focusedKey]);
      assert.equal(
        retained.getVirtualItems().find((row) => row.key === 'post-1')?.index,
        58,
      );
      assert.ok(!mountedKeys(retained).includes(reordered[5]));

      const removed = reordered.filter((key) => key !== 'post-1' && key !== focusedKey);
      retained.setOptions({
        ...retained.options,
        ...retentionOptions(removed, retainedKeys, focusedKey),
      });
      assertRetainedKeys(retained, removed, []);
      assert.ok(!mountedKeys(retained).includes(removed[58]));
      assert.ok(retained.getVirtualItems().every((row) => row.index < removed.length));
    }
  });

  it('removes offscreen rows from the mounted range after retention and focus are released', () => {
    const retained = createVirtualizer(ids, {
      ...retentionOptions(ids, ['post-0']),
    });
    assert.ok(mountedKeys(retained).includes('post-0'));
    retained.setOptions({
      ...retained.options,
      ...retentionOptions(ids, [], 'post-0'),
    });
    assert.ok(mountedKeys(retained).includes('post-0'));
    retained.setOptions({ ...retained.options, ...retentionOptions(ids) });
    assertRetainedKeys(retained, ids, []);
    assert.ok(!mountedKeys(retained).includes('post-0'));
  });

  it('keeps measurement, lane and total-height geometry identical when additional rows stay mounted', () => {
    const ordinary = createVirtualizer(ids);
    const retained = createVirtualizer(ids, {
      ...retentionOptions(ids, ['post-0', 'post-59']),
    });
    for (const virtualizer of [ordinary, retained]) {
      virtualizer.getTotalSize();
      for (let index = 0; index < ids.length; index++)
        virtualizer.resizeItem(index, 120 + (index % 5) * 75);
      virtualizer.getTotalSize();
      virtualizer.resizeItem(0, 950);
      virtualizer.getTotalSize();
    }
    assert.equal(retained.getTotalSize(), ordinary.getTotalSize());
    assert.deepEqual(retained.measurementsCache, ordinary.measurementsCache);
    const expectedKeys = new Set([...mountedKeys(ordinary), 'post-0', 'post-59']);
    assert.deepEqual(
      mountedKeys(retained),
      ids.filter((key) => expectedKeys.has(key)),
    );
  });
});

describe('bounded pixel preload horizon', () => {
  const count = 2_000;
  const keys = Array.from({ length: count }, (_, index) => `item-${index}`);
  const indices = new Map(keys.map((key, index) => [key, index]));
  const range: Range = { startIndex: 200, endIndex: 203, overscan: 4, count };
  const measurements = keys.map((_, index) => ({
    start: index * 100,
    end: index * 100 + 100,
  }));
  const settings = {
    measurements,
    scrollOffset: 20_000,
    viewportHeight: 400,
    viewportMultiplier: 3,
    maxExtraItems: 24,
  };
  const ordinary = () => getMountedMasonryIndexes(range, indices, [], null);

  it('adds only nearby geometry and never exceeds the extra DOM budget', () => {
    const normal = new Set(ordinary());
    const mounted = getMountedMasonryIndexes(range, indices, [], null, settings);
    const extra = mounted.filter((index) => !normal.has(index));
    assert.ok(extra.length > 4);
    assert.ok(extra.length <= 24);
    for (const index of extra) {
      const item = measurements[index];
      assert.ok(item.start <= 21_600 && item.end >= 18_800);
    }
    assert.ok(mounted.length < count / 10);
    assert.deepEqual(
      mounted,
      [...new Set(mounted)].sort((a, b) => a - b),
    );
  });

  it('uses the requested small-screen bound and ignores unavailable/invalid geometry', () => {
    const dense = measurements.map((_, index) => ({
      start: index * 5,
      end: index * 5 + 5,
    }));
    const normal = new Set(ordinary());
    const mounted = getMountedMasonryIndexes(range, indices, [], null, {
      ...settings,
      measurements: dense,
      scrollOffset: 1_000,
      maxExtraItems: 12,
    });
    assert.equal(mounted.filter((index) => !normal.has(index)).length, 12);
    for (const invalid of [
      { viewportHeight: 0 },
      { viewportMultiplier: NaN },
      { scrollOffset: Infinity },
      { maxExtraItems: 0 },
      { measurements: [] },
    ])
      assert.deepEqual(
        getMountedMasonryIndexes(range, indices, [], null, { ...settings, ...invalid }),
        ordinary(),
      );
  });

  it('pauses extra mounting during restoration while keeping ordinary overscan, retention and focus', () => {
    const kept = ['item-0', 'item-1999'];
    assert.deepEqual(
      getMountedMasonryIndexes(range, indices, kept, 'item-1500', {
        ...settings,
        restoring: true,
      }),
      [...new Set([...ordinary(), 0, 1500, 1999])].sort((a, b) => a - b),
    );
    const mounted = getMountedMasonryIndexes(range, indices, kept, 'item-1500', settings);
    assert.ok(mounted.includes(0) && mounted.includes(1500) && mounted.includes(1999));
  });

  it('does not assume monotonic mixed-lane starts after card measurement', () => {
    const mixed = measurements.map((item) => ({ ...item }));
    mixed[212] = { start: 500_000, end: 500_400 };
    mixed[214] = { start: 20_500, end: 20_800 };
    const mounted = getMountedMasonryIndexes(range, indices, [], null, {
      ...settings,
      measurements: mixed,
    });
    assert.ok(!mounted.includes(212));
    assert.ok(mounted.includes(214));
  });

  it('reads a bounded geometry neighborhood rather than every loaded post', () => {
    let reads = 0;
    const measured = new Proxy(measurements, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    getMountedMasonryIndexes(range, indices, [], null, {
      ...settings,
      measurements: measured,
      maxExtraItems: 12,
    });
    assert.ok(reads <= 12 * 8);
  });

  it('keeps measured geometry, lane assignment and total height unchanged in real list/masonry virtualizers', () => {
    for (const lanes of [1, 3]) {
      const ordinary = createVirtualizer(ids, { lanes, overscan: 4 });
      const retained = createVirtualizer(ids, { lanes, overscan: 4 });
      retained.setOptions({
        ...retained.options,
        rangeExtractor: (current) =>
          getMountedMasonryIndexes(
            current,
            new Map(ids.map((key, index) => [key, index])),
            [],
            null,
            {
              measurements: retained.measurementsCache,
              scrollOffset: 2400,
              viewportHeight: 600,
              viewportMultiplier: 3,
              maxExtraItems: 12,
            },
          ),
      });
      const baseCount = ordinary.getVirtualItems().length;
      const warmCount = retained.getVirtualItems().length;
      assert.ok(warmCount > baseCount && warmCount <= baseCount + 12);
      assert.deepEqual(retained.measurementsCache, ordinary.measurementsCache);
      assert.equal(retained.getTotalSize(), ordinary.getTotalSize());
    }
  });
});
