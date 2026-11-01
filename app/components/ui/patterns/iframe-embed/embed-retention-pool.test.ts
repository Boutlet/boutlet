import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EmbedRetentionPool } from './embed-retention-pool';

test('far ready viewers have an exact LRU bound, and revisiting one changes eviction order', () => {
  const pool = new EmbedRetentionPool(3);
  const retained = new Set<number>();
  const entries = Array.from({ length: 12 }, (_, index) =>
    pool.register((value) => (value ? retained.add(index) : retained.delete(index))),
  );
  assert.deepEqual(
    [...retained].sort((a, b) => a - b),
    [9, 10, 11],
  );
  entries[0].touch();
  assert.deepEqual(
    [...retained].sort((a, b) => a - b),
    [0, 10, 11],
  );
  entries[11].dispose();
  assert.deepEqual(
    [...retained].sort((a, b) => a - b),
    [0, 9, 10],
  );
  for (const entry of entries) entry.dispose();
  assert.equal(pool.size, 0);
  assert.equal(retained.size, 0);
});

test('near and interacting viewers are protected independently of the far budget', () => {
  const pool = new EmbedRetentionPool(2);
  const states = Array<boolean>(8).fill(false);
  const entries = states.map((_, index) =>
    pool.register((value) => {
      states[index] = value;
    }),
  );
  entries[0].update({ near: true, interacting: false });
  entries[1].update({ near: false, interacting: true });
  entries[2].update({ near: true, interacting: true });
  assert.deepEqual(states, [true, true, true, false, false, false, true, true]);
  entries[0].update({ near: false, interacting: false });
  assert.deepEqual(states, [true, true, true, false, false, false, false, true]);
  pool.setLimit(0);
  assert.deepEqual(states, [false, true, true, false, false, false, false, false]);
  for (const entry of entries) entry.dispose();
});

test('responsive budgets shrink existing far viewers without dropping focused viewers', () => {
  const pool = new EmbedRetentionPool(6);
  const states = Array<boolean>(10).fill(false);
  const entries = states.map((_, index) =>
    pool.register((value) => {
      states[index] = value;
    }),
  );
  entries[0].update({ near: false, interacting: true });
  pool.setLimit(3);
  assert.deepEqual(
    states.map((value, index) => (value ? index : -1)).filter((index) => index >= 0),
    [0, 7, 8, 9],
  );
  pool.setLimit(6);
  assert.equal(states.filter(Boolean).length, 7);
  for (const entry of entries) entry.dispose();
});

test('disposed callbacks cannot retain rows or revive pool entries', () => {
  const pool = new EmbedRetentionPool(1);
  const changes: boolean[] = [];
  const entry = pool.register((value) => changes.push(value));
  entry.dispose();
  entry.dispose();
  entry.update({ near: true, interacting: true });
  entry.touch();
  assert.deepEqual(changes, [true, false]);
  assert.equal(pool.size, 0);
});
