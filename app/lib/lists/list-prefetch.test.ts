import assert from 'node:assert/strict';
import test from 'node:test';

import {
  listPrefetchDistance,
  listPrefetchFailed,
  ListPrefetchGate,
} from './list-prefetch';

test('viewport preloading uses layout ratios with bounded margins and a legacy fallback', () => {
  assert.equal(listPrefetchDistance(800, 2), 1600);
  assert.equal(listPrefetchDistance(800, 1.5), 1200);
  assert.equal(listPrefetchDistance(320, 2), 800);
  assert.equal(listPrefetchDistance(2000, 1.5), 2400);
  assert.equal(listPrefetchDistance(1000), 400);
  assert.equal(listPrefetchDistance(1000, NaN), 400);
  assert.equal(listPrefetchDistance(1000, 0), 400);
  assert.equal(listPrefetchDistance(0, 2), 0);
  assert.equal(listPrefetchDistance(Infinity, 2), 0);
});

test('one progress key has one automatic attempt across observer/effect rebuilds', () => {
  const gate = new ListPrefetchGate();
  const progress = {
    scopeKey: 'home',
    progressKey: 'first',
    loadedPageCount: 1,
    itemCount: 20,
  };
  gate.update(progress);
  const first = gate.request()!;
  assert.ok(first);
  gate.update({ ...progress });
  assert.equal(
    gate.request(),
    null,
    'a rebuilt observer cannot overlap a pending request',
  );
  gate.settle(first, false);
  gate.update({ ...progress });
  assert.equal(
    gate.request(),
    null,
    'settling without cursor progress cannot repeat the page',
  );
});

test('a stale request cannot settle or unlock the next scope request', () => {
  const gate = new ListPrefetchGate();
  gate.update({ scopeKey: 'home', progressKey: 'first' });
  const previous = gate.request()!;
  gate.update({ scopeKey: 'channel', progressKey: 'first' });
  const current = gate.request()!;
  assert.ok(current);
  assert.equal(gate.settle(previous, false), false);
  assert.equal(gate.request(), null);
  assert.equal(gate.settle(current, false), true);
  assert.equal(gate.request(), null);
});

test('empty and deduplication-only pages stop automatic continuation until real manual progress', () => {
  for (const itemCount of [0, 20]) {
    const gate = new ListPrefetchGate();
    gate.update({ scopeKey: 'home', progressKey: 'p1', loadedPageCount: 1, itemCount });
    const first = gate.request()!;
    gate.update({ scopeKey: 'home', progressKey: 'p2', loadedPageCount: 2, itemCount });
    gate.settle(first, false);
    assert.equal(gate.request(), null, 'a new cursor with no new cards is stalled');

    gate.update({
      scopeKey: 'home',
      progressKey: 'p3',
      loadedPageCount: 3,
      itemCount: itemCount + 20,
    });
    assert.ok(
      gate.request(),
      'a successful manual load with new cards resumes preloading',
    );
  }
});

test('a refreshed head resets a failed or stalled page without requiring more items', () => {
  for (const failed of [false, true]) {
    const gate = new ListPrefetchGate();
    gate.update({
      scopeKey: 'home',
      progressKey: 'old-head',
      loadedPageCount: 1,
      itemCount: 20,
    });
    const old = gate.request()!;
    if (!failed)
      gate.update({
        scopeKey: 'home',
        progressKey: 'stalled-second-page',
        loadedPageCount: 2,
        itemCount: 20,
      });
    gate.settle(old, failed);
    assert.equal(gate.request(), null);
    gate.update({
      scopeKey: 'home',
      progressKey: 'fresh-head',
      loadedPageCount: 1,
      itemCount: 20,
    });
    assert.ok(gate.request());
  }
});

test('React Query errors resolved as values and combined page results pause preloading', () => {
  assert.equal(listPrefetchFailed({ isError: true }), true);
  assert.equal(listPrefetchFailed({ isError: false }), false);
  assert.equal(listPrefetchFailed([{ isError: false }, { isError: true }]), true);
  assert.equal(listPrefetchFailed([[{ isError: true }]]), true);
  assert.equal(listPrefetchFailed([undefined, { isError: false }]), false);
  assert.equal(listPrefetchFailed(null), false);
  const gate = new ListPrefetchGate();
  gate.update({
    scopeKey: 'explore',
    progressKey: 'first',
    itemCount: 20,
    loadedPageCount: 1,
  });
  const first = gate.request()!;
  gate.settle(first, listPrefetchFailed([{ isError: true }, { isError: false }]));
  assert.equal(gate.request(), null);
  gate.update({
    scopeKey: 'explore',
    progressKey: 'manual-success',
    itemCount: 40,
    loadedPageCount: 2,
  });
  assert.ok(gate.request());
});
