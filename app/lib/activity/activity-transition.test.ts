import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activityTransitionAt, scheduleActivityTransition } from './activity-transition';
import type { ActivityPageData } from './types';

test('refreshes once after a deadline and cancels pending work on navigation', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let count = 0;
  const cancel = scheduleActivityTransition(2000, () => count++);
  t.mock.timers.tick(999);
  assert.equal(count, 0);
  t.mock.timers.tick(26);
  assert.equal(count, 1);
  t.mock.timers.tick(5000);
  assert.equal(count, 1);
  cancel();
  const canceled = scheduleActivityTransition(10000, () => count++);
  canceled();
  t.mock.timers.tick(10000);
  assert.equal(count, 1);
});

test('handles stale SSR snapshots and distant deadlines without early revalidation', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let count = 0;
  scheduleActivityTransition(999, () => count++);
  t.mock.timers.tick(25);
  assert.equal(count, 1);
  const future = Date.now() + 3_000_000_000;
  const cancel = scheduleActivityTransition(future, () => count++);
  t.mock.timers.tick(2_147_483_647);
  assert.equal(count, 1);
  t.mock.timers.tick(852_516_378);
  assert.equal(count, 2);
  cancel();
});

test('unavailable or malformed transition times do not invalidate unrelated caches', () => {
  for (const nextTransitionAt of [undefined, null, 'invalid']) {
    assert.equal(activityTransitionAt({ nextTransitionAt } as ActivityPageData), null);
  }
  const at = '2026-10-21T01:00:00.000Z';
  assert.equal(
    activityTransitionAt({ nextTransitionAt: at } as ActivityPageData),
    Date.parse(at),
  );
});
