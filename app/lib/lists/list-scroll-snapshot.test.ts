/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  captureListScrollSnapshot,
  createListScrollKey,
  createListScrollSnapshotStore,
  getListScrollTarget,
} from './list-scroll-snapshot';

const snapshot = {
  scrollTop: 900,
  anchorId: 'post-8',
  anchorOffset: -40,
  savedAt: 1000,
};

describe('list scroll restoration', () => {
  it('captures the partially visible first item relative to the inner scrolling viewport', () => {
    assert.deepEqual(
      captureListScrollSnapshot(
        {
          scrollTop: 900,
          viewportTop: 100,
          viewportHeight: 600,
          items: [
            { id: 'post-7', top: -200, bottom: 60 },
            { id: 'post-8', top: 60, bottom: 280 },
            { id: 'post-9', top: 280, bottom: 520 },
          ],
        },
        1000,
      ),
      snapshot,
    );
  });

  it('captures the visually first Masonry item even when DOM order differs between lanes', () => {
    const result = captureListScrollSnapshot(
      {
        scrollTop: 900,
        viewportTop: 100,
        viewportHeight: 600,
        items: [
          { id: 'not-visible', top: -200, bottom: 100 },
          { id: 'later-in-left-lane', top: 240, bottom: 620 },
          { id: 'top-in-right-lane', top: 60, bottom: 220 },
          { id: 'same-top-next-lane', top: 60, bottom: 380 },
        ],
      },
      1000,
    );
    assert.equal(result.anchorId, 'top-in-right-lane');
    assert.equal(result.anchorOffset, -40);
  });

  it('keeps the visible item in place after items are inserted or resized above it', () => {
    const target = getListScrollTarget(snapshot, {
      scrollTop: 900,
      viewportTop: 100,
      viewportHeight: 600,
      scrollHeight: 3000,
      anchorTop: 260,
    });
    assert.equal(target, 1100);
  });

  it('restores an unmounted virtual anchor from its absolute item offset', () => {
    assert.equal(
      getListScrollTarget(snapshot, {
        scrollTop: 0,
        viewportTop: 100,
        viewportHeight: 600,
        scrollHeight: 3000,
        anchorScrollOffset: 1060,
      }),
      1100,
    );
  });

  it('prefers measured DOM geometry to a virtual estimate once the anchor mounts', () => {
    assert.equal(
      getListScrollTarget(snapshot, {
        scrollTop: 900,
        viewportTop: 100,
        viewportHeight: 600,
        scrollHeight: 3000,
        anchorTop: 260,
        anchorScrollOffset: 1500,
      }),
      1100,
    );
  });

  it('falls back to absolute scroll when the anchor is removed and clamps short lists', () => {
    assert.equal(
      getListScrollTarget(snapshot, {
        scrollTop: 0,
        viewportTop: 100,
        viewportHeight: 600,
        scrollHeight: 1000,
      }),
      400,
    );
    assert.equal(
      getListScrollTarget(snapshot, {
        scrollTop: 0,
        viewportTop: 0,
        viewportHeight: 600,
        scrollHeight: 300,
      }),
      0,
    );
  });

  it('keeps separate entries for history, queries, and viewers', () => {
    const store = createListScrollSnapshotStore();
    const keys = [
      createListScrollKey('alice', 'entry-a', 'home'),
      createListScrollKey('alice', 'entry-b', 'home'),
      createListScrollKey('alice', 'entry-a', 'channels'),
      createListScrollKey('bob', 'entry-a', 'home'),
    ];
    assert.equal(new Set(keys).size, 4);
    store.set(keys[0], 'alice', snapshot);
    for (const key of keys.slice(1)) assert.equal(store.get(key, 1001), undefined);
    store.set(keys[3], 'bob', snapshot);
    store.clearScope('alice');
    assert.equal(store.get(keys[0], 1001), undefined);
    assert.deepEqual(store.get(keys[3], 1001), snapshot);
  });

  it('separates layout snapshots without requiring a different data query key', () => {
    const single = createListScrollKey('alice', 'entry-a', 'home', 'list');
    const masonry = createListScrollKey('alice', 'entry-a', 'home', 'masonry');
    assert.notEqual(single, masonry);
    assert.equal(
      createListScrollKey('alice', 'entry-a', 'home'),
      JSON.stringify(['alice', 'entry-a', 'home']),
    );
  });

  it('expires snapshots and bounds memory without evicting recently saved entries', () => {
    const store = createListScrollSnapshotStore(100, 2);
    store.set('old', 'alice', { ...snapshot, savedAt: 1000 });
    store.set('recent', 'alice', { ...snapshot, savedAt: 1050 });
    assert.equal(store.get('old', 1100), undefined);
    assert.ok(store.get('recent', 1100));
    store.set('another', 'alice', { ...snapshot, savedAt: 1100 });
    store.set('recent', 'alice', { ...snapshot, savedAt: 1110 });
    store.set('newest', 'alice', { ...snapshot, savedAt: 1120 });
    assert.equal(store.get('another', 1120), undefined);
    assert.ok(store.get('recent', 1120));
    assert.ok(store.get('newest', 1120));
  });

  it('does not invent an anchor when loading or an empty list leaves no visible items', () => {
    const empty = captureListScrollSnapshot({
      scrollTop: 0,
      viewportTop: 100,
      viewportHeight: 600,
      items: [],
    });
    assert.equal(empty.anchorId, null);
    assert.equal(empty.anchorOffset, 0);
    assert.equal(empty.scrollTop, 0);
  });
});
