/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type VirtualItem, Virtualizer } from '@tanstack/react-virtual';
import { renderToString } from 'react-dom/server';

import { getListScrollTarget } from '~/lib/lists/list-scroll-snapshot';

import {
  getMasonryFallbackTemplate,
  getMasonryLayout,
  getMasonryLoadBoundaryOffset,
  getMasonryScrollMargin,
} from './layout';
import { MasonryMeasurementCache } from './measurement-cache';
import { VirtualMasonry } from './virtual-masonry';

function createVirtualizer(
  ids: string[],
  extra: Partial<Virtualizer<HTMLElement, HTMLDivElement>['options']> = {},
) {
  return new Virtualizer<HTMLElement, HTMLDivElement>({
    count: ids.length,
    getScrollElement: () => null,
    getItemKey: (index) => ids[index],
    estimateSize: () => 300,
    lanes: 3,
    laneAssignmentMode: 'measured',
    gap: 16,
    scrollMargin: 80,
    initialRect: { width: 1000, height: 600 },
    scrollToFn: () => {},
    observeElementOffset: () => {},
    observeElementRect: () => {},
    ...extra,
  });
}
const measurement = (key: string): VirtualItem => ({
  key,
  index: 0,
  start: 0,
  size: 100,
  end: 100,
  lane: 0,
});

describe('masonry geometry', () => {
  it('caps server-rendered responsive tracks at the same maximum lane count', () => {
    assert.equal(
      getMasonryFallbackTemplate({ maxColumns: 3, minColumnWidth: 300, gap: 16 }),
      'repeat(auto-fit, minmax(min(100%, max(300px, calc((100% - 32px) / 3))), 1fr))',
    );
    assert.equal(getMasonryFallbackTemplate({ columns: 1 }), 'repeat(1, minmax(0, 1fr))');
  });
  it('uses the available container width and preserves the requested gap', () => {
    assert.deepEqual(getMasonryLayout({ width: 632 }), {
      columns: 2,
      columnWidth: 308,
      gap: 16,
    });
    assert.equal(getMasonryLayout({ width: 615 }).columns, 1);
    assert.equal(getMasonryLayout({ width: 616 }).columns, 2);
    assert.equal(getMasonryLayout({ width: 1200 }).columns, 3);
    assert.equal(getMasonryLayout({ width: 3000 }).columns, 3);
  });

  it('supports single-column mode independently of viewport size', () => {
    assert.deepEqual(getMasonryLayout({ width: 1200, columns: 1 }), {
      columns: 1,
      columnWidth: 1200,
      gap: 16,
    });
    assert.equal(getMasonryLayout({ width: 240 }).columnWidth, 240);
    assert.equal(getMasonryLayout({ width: 0 }).columns, 1);
  });

  it('does not produce invalid geometry with hidden or malformed dimensions', () => {
    const layout = getMasonryLayout({
      width: NaN,
      minColumnWidth: 0,
      maxColumns: Infinity,
      gap: -20,
    });
    assert.deepEqual(layout, { columns: 1, columnWidth: 0, gap: 0 });
  });

  it('accounts for a nested scroll element border and preceding toolbar', () => {
    assert.equal(
      getMasonryScrollMargin({
        containerTop: -330,
        scrollElementTop: 20,
        scrollElementBorderTop: 2,
        scrollTop: 432,
      }),
      80,
    );
  });
});

describe('measured masonry with TanStack Virtual', () => {
  it('loads at the shortest complete lane, independently of the mounted range', () => {
    const ids = Array.from({ length: 90 }, (_, index) => `item-${index}`);
    const virtualizer = createVirtualizer(ids, {
      laneAssignmentMode: 'estimate',
    });
    virtualizer.getTotalSize();
    virtualizer.resizeItem(0, 1400);
    virtualizer.resizeItem(1, 100);
    virtualizer.getTotalSize();

    const loaded = virtualizer.measurementsCache;
    const laneEnds = [0, 1, 2].map((lane) =>
      Math.max(...loaded.filter((item) => item.lane === lane).map((item) => item.end)),
    );
    const boundary = getMasonryLoadBoundaryOffset(loaded, 3)!;
    assert.equal(boundary, Math.min(...laneEnds));
    assert.ok(boundary < Math.max(...laneEnds));
    assert.ok(!virtualizer.getVirtualItems().some((item) => item.end === boundary));
    assert.ok(
      boundary > Math.max(...virtualizer.getVirtualItems().map((item) => item.end)),
    );
  });

  it('advances the load boundary on append without moving existing cards', () => {
    const ids = Array.from({ length: 30 }, (_, index) => `post-${index}`);
    const virtualizer = createVirtualizer(ids, {
      laneAssignmentMode: 'estimate',
    });
    virtualizer.getTotalSize();
    const before = virtualizer.measurementsCache;
    const oldBoundary = getMasonryLoadBoundaryOffset(before, 3)!;
    ids.push(...Array.from({ length: 20 }, (_, index) => `next-${index}`));
    virtualizer.setOptions({ ...virtualizer.options, count: ids.length });
    virtualizer.getTotalSize();
    assert.ok(
      getMasonryLoadBoundaryOffset(virtualizer.measurementsCache, 3)! > oldBoundary,
    );
    assert.deepEqual(virtualizer.measurementsCache.slice(0, 30), before);
  });

  it('uses a single list end including its scrollport origin', () => {
    const virtualizer = createVirtualizer(['one', 'two', 'three'], {
      lanes: 1,
      scrollMargin: 80,
      estimateSize: () => 120,
      gap: 16,
    });
    virtualizer.getTotalSize();
    assert.equal(getMasonryLoadBoundaryOffset(virtualizer.measurementsCache, 1), 472);
    virtualizer.resizeItem(2, 200);
    virtualizer.getTotalSize();
    assert.equal(getMasonryLoadBoundaryOffset(virtualizer.measurementsCache, 1), 552);
  });

  it('reuses geometry across scroll ranges and stops once lane tails are found', () => {
    const ids = Array.from({ length: 90 }, (_, index) => `item-${index}`);
    const virtualizer = createVirtualizer(ids, {
      laneAssignmentMode: 'estimate',
    });
    virtualizer.getTotalSize();
    const geometry = virtualizer.measurementsCache;
    let reads = 0;
    const counted = new Proxy(geometry, {
      get(target, property, receiver) {
        if (typeof property === 'string' && /^\d+$/.test(property)) reads++;
        return Reflect.get(target, property, receiver);
      },
    });
    const expected = getMasonryLoadBoundaryOffset(counted, 3);
    assert.equal(reads, 3);
    virtualizer.scrollOffset = 3000;
    virtualizer.getVirtualItems();
    assert.equal(virtualizer.measurementsCache, geometry);
    assert.equal(getMasonryLoadBoundaryOffset(geometry, 3), expected);
  });

  it('keeps existing items in place when a subsequent REST page is appended', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `post-${i}`);
    const virtualizer = createVirtualizer(ids);
    virtualizer.getTotalSize();
    for (let i = 0; i < 12; i++) virtualizer.resizeItem(i, 100 + (i % 5) * 90);
    virtualizer.getTotalSize();
    const before = virtualizer.measurementsCache.map((item) => ({ ...item }));
    ids.push(...Array.from({ length: 20 }, (_, i) => `next-${i}`));
    virtualizer.setOptions({ ...virtualizer.options, count: ids.length });
    virtualizer.getTotalSize();
    assert.deepEqual(virtualizer.measurementsCache.slice(0, 30), before);
    assert.ok(virtualizer.getVirtualItems().length < ids.length);
  });

  it('remeasures growing media without overlap in any vertical lane', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `item-${i}`);
    const virtualizer = createVirtualizer(ids);
    virtualizer.getTotalSize();
    for (let i = 0; i < ids.length; i++) virtualizer.resizeItem(i, 120 + (i % 4) * 75);
    virtualizer.getTotalSize();
    const before = virtualizer.measurementsCache.map((item) => ({ ...item }));
    virtualizer.resizeItem(0, 700);
    virtualizer.getTotalSize();
    const after = virtualizer.measurementsCache;
    assert.equal(after[0].size, 700);
    assert.deepEqual(
      after.map((item) => item.lane),
      before.map((item) => item.lane),
    );
    for (let lane = 0; lane < 3; lane++) {
      const entries = after.filter((item) => item.lane === lane);
      for (let i = 1; i < entries.length; i++)
        assert.equal(entries[i].start, entries[i - 1].end + 16);
    }
  });

  it('restores measured sizes by stable ID and computes unmounted anchor offsets', () => {
    const ids = Array.from({ length: 90 }, (_, i) => `item-${i}`);
    const original = createVirtualizer(ids);
    original.getTotalSize();
    for (let i = 0; i < 60; i++) original.resizeItem(i, 100 + (i % 5) * 75);
    const snapshot = original.takeSnapshot();
    const restored = createVirtualizer(ids, { initialMeasurementsCache: snapshot });
    restored.getTotalSize();
    for (const measured of snapshot)
      assert.equal(restored.measurementsCache[measured.index].size, measured.size);
    assert.ok(restored.measurementsCache[50].start > 600);
    assert.ok(!restored.getVirtualItems().some((item) => item.index === 50));
  });
});

it('handles empty geometry and ignores lanes with no loaded cards', () => {
  assert.equal(getMasonryLoadBoundaryOffset([], 3), null);
  assert.equal(getMasonryLoadBoundaryOffset([{ lane: 0, end: 500 }], 3), 500);
  assert.equal(
    getMasonryLoadBoundaryOffset(
      [
        { lane: 0, end: 500 },
        { lane: 1, end: 350 },
      ],
      3,
    ),
    350,
  );
});

describe('bounded masonry measurement snapshots', () => {
  it('evicts least recently used routes and isolates scope/layout keys', () => {
    const cache = new MasonryMeasurementCache(2, 10);
    cache.set('viewer-a:masonry:320', [measurement('a')]);
    cache.set('viewer-b:masonry:320', [measurement('b')]);
    cache.get('viewer-a:masonry:320');
    cache.set('viewer-a:list:1000', [measurement('c')]);
    assert.equal(cache.get('viewer-b:masonry:320'), undefined);
    assert.equal(cache.get('viewer-a:masonry:320')?.[0].key, 'a');
    assert.equal(cache.get('viewer-a:list:1000')?.[0].key, 'c');
  });

  it('bounds total retained measurements and expires inactive snapshots', () => {
    let time = 0;
    const cache = new MasonryMeasurementCache(10, 3, 100, () => time);
    cache.set('first', [measurement('a'), measurement('b')]);
    cache.set('second', [measurement('c'), measurement('d')]);
    assert.equal(cache.get('first'), undefined);
    time = 101;
    assert.equal(cache.get('second'), undefined);
  });

  it('does not share mutable entries or erase useful data on an empty cleanup', () => {
    const cache = new MasonryMeasurementCache();
    const source = measurement('a');
    cache.set('key', [source]);
    source.size = 999;
    cache.get('key')![0].size = 888;
    cache.set('key', []);
    assert.equal(cache.get('key')![0].size, 100);
  });
});

it('renders readable stable item markup during SSR without viewport assumptions', () => {
  const items = [
    { id: 'one', text: '첫 포스트' },
    { id: 'two', text: '두 번째 포스트' },
  ];
  const markup = renderToString(
    <VirtualMasonry
      items={items}
      getItemKey={(item) => item.id}
      renderItem={(item) => <article>{item.text}</article>}
      scrollElement={null}
      aria-label="홈 포스트"
    />,
  );
  assert.match(markup, /첫 포스트/);
  assert.match(markup, /두 번째 포스트/);
  assert.match(markup, /data-list-item-id="one"/);
  assert.match(markup, /role="list" aria-label="홈 포스트"/);
  assert.doesNotMatch(markup, /position:absolute|data-virtual-masonry-spacer/);
  assert.equal(
    renderToString(
      <VirtualMasonry
        items={items}
        getItemKey={(item) => item.id}
        renderItem={(item) => <article>{item.text}</article>}
        scrollElement={null}
        aria-label="홈 포스트"
      />,
    ),
    markup,
  );
});

it('bounds rich fallback card mounting on return to a large cached feed', () => {
  const items = Array.from({ length: 1000 }, (_, index) => ({ id: `post-${index}` }));
  let renders = 0;
  const markup = renderToString(
    <VirtualMasonry
      items={items}
      getItemKey={(item) => item.id}
      renderItem={(item) => {
        renders++;
        return <article>{item.id}</article>;
      }}
      scrollElement={null}
    />,
  );
  assert.equal(renders, 20);
  assert.equal((markup.match(/role="listitem"/g) ?? []).length, 20);
  assert.match(markup, /aria-posinset="20" aria-setsize="1000"/);
  assert.doesNotMatch(markup, /data-list-item-id="post-20"/);
});

it('allows callers to choose a smaller deterministic fallback batch', () => {
  const items = Array.from({ length: 100 }, (_, index) => ({ id: `post-${index}` }));
  const markup = renderToString(
    <VirtualMasonry
      items={items}
      getItemKey={(item) => item.id}
      renderItem={(item) => <article>{item.id}</article>}
      scrollElement={null}
      initialItemCount={5}
    />,
  );
  assert.equal((markup.match(/role="listitem"/g) ?? []).length, 5);
  assert.match(markup, /aria-posinset="5" aria-setsize="100"/);
});

it('retains late media heights on remount and resolves anchors from rebuilt geometry', () => {
  const ids = Array.from({ length: 90 }, (_, index) => `item-${index}`);
  const original = createVirtualizer(ids);
  original.getTotalSize();
  for (let index = 0; index < 60; index++) {
    original.resizeItem(index, 100 + (index % 5) * 75);
    original.getTotalSize();
  }
  original.resizeItem(0, 950);
  original.getTotalSize();
  const restored = createVirtualizer(ids, {
    initialMeasurementsCache: original.takeSnapshot(),
  });
  restored.getTotalSize();
  assert.equal(restored.measurementsCache[0].size, 950);
  const anchor = restored.measurementsCache[50];
  assert.equal(anchor.key, 'item-50');
  assert.ok(!restored.getVirtualItems().some((item) => item.key === anchor.key));
  // Lanes may be rebuilt from the latest sizes. Restore by the current anchor
  // offset, rather than assuming the old whole-grid positions remain identical.
  const savedViewportOffset = 24;
  const scrollTarget = getListScrollTarget(
    {
      scrollTop: original.measurementsCache[50].start - savedViewportOffset,
      anchorId: 'item-50',
      anchorOffset: savedViewportOffset,
      savedAt: 0,
    },
    {
      scrollTop: 0,
      viewportTop: 0,
      scrollHeight: restored.getTotalSize() + 80,
      viewportHeight: 600,
      anchorScrollOffset: anchor.start,
    },
  );
  assert.equal(anchor.start - scrollTarget, savedViewportOffset);
});
