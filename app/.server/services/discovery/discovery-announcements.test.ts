import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  decodeDiscoveryCursor,
  discoverySnapshotKey,
  encodeDiscoveryCursor,
  normalizedDiscoveryFilters,
} from './discovery.core';
import type { DiscoverySnapshotItem } from './discovery.types';
import {
  type AnnouncementCursorState,
  isHomeAnnouncementFeed,
  readHomeAnnouncementPage,
} from './discovery-announcements';

function fixture(normalCount = 65, slots = [6, 18, 30, 42]) {
  const rows: DiscoverySnapshotItem[] = Array.from({ length: normalCount }, (_, i) => ({
    postId: `post-${i + 1}`,
    authorId: `user-${i + 1}`,
    ordinal: 0,
    announcementSlot: null,
  }));
  slots.forEach((slot, i) =>
    rows.splice(Math.min(slot - 1, rows.length), 0, {
      postId: `notice-${i + 1}`,
      authorId: 'official',
      ordinal: 0,
      announcementSlot: slot,
    }),
  );
  return rows.map((row, i) => ({ ...row, ordinal: i + 1 }));
}

async function collect(
  rows: DiscoverySnapshotItem[],
  limits: number[],
  hidden = new Set<string>(),
  afterPage?: (page: number, hidden: Set<string>) => void,
) {
  let position = 0;
  let announcements: AnnouncementCursorState = { position: 0, emitted: 0 };
  const result: string[] = [];
  for (let page = 0; page < 500; page += 1) {
    const next = await readHomeAnnouncementPage({
      position,
      announcements,
      limit: limits[page % limits.length],
      // Tiny storage batches exercise the boundaries independently of page size.
      readBatch: async (after, notices) =>
        rows
          .filter(
            (row) => row.ordinal > after && (row.announcementSlot != null) === notices,
          )
          .slice(0, 3),
      visibleIds: async (batch) =>
        batch.filter((row) => !hidden.has(row.postId)).map((row) => row.postId),
    });
    result.push(...next.ids);
    assert.equal(new Set(result).size, result.length, 'pagination never repeats an ID');
    assert.equal(next.announcements.emitted, result.length);
    if (!next.hasMore) return result;
    assert.ok(next.ids.length > 0, 'do not produce empty continuation pages');
    // Round-trip the actual wire cursor, as SSR and API consumers do.
    const decoded = decodeDiscoveryCursor(
      encodeDiscoveryCursor({
        v: 1,
        snapshot: '12345678-1234-1234-1234-123456789abc',
        scope: 'viewer',
        position: next.position,
        announcements: next.announcements,
        expires: 2000,
      }),
      'viewer',
      1000,
    );
    position = decoded.position;
    announcements = decoded.announcements!;
    afterPage?.(page, hidden);
  }
  assert.fail('pagination did not terminate');
}

test('6/18/30/42 placement is identical for one-item, full and changing page sizes', async () => {
  const rows = fixture();
  for (const limits of [[1], [3], [6], [18], [20], [100], [2, 7, 1, 20]]) {
    const ids = await collect(rows, limits);
    assert.deepEqual(
      ids,
      rows.map((row) => row.postId),
    );
    [6, 18, 30, 42].forEach((slot, i) => assert.equal(ids[slot - 1], `notice-${i + 1}`));
  }
});

test('live exclusions do not move the latest notice ahead of five visible posts', async () => {
  const rows = fixture();
  const hidden = new Set(['post-1', 'post-2', 'post-3', 'post-4', 'post-12', 'post-20']);
  const ids = await collect(rows, [3, 1, 20], hidden);
  [6, 18, 30, 42].forEach((slot, i) => assert.equal(ids[slot - 1], `notice-${i + 1}`));
  assert.deepEqual(
    new Set(ids),
    new Set(rows.filter((row) => !hidden.has(row.postId)).map((row) => row.postId)),
  );
});

test('a pending notice is reauthorized after each cursor; removed notices never reappear', async () => {
  const ids = await collect(fixture(), [5, 20], new Set(), (page, hidden) => {
    if (page === 0) hidden.add('notice-1');
    if (page === 1) hidden.add('notice-3');
  });
  assert.ok(!ids.includes('notice-1'));
  assert.ok(!ids.includes('notice-3'));
  assert.equal(ids[17], 'notice-2');
  assert.equal(ids[41], 'notice-4');
  assert.equal(ids.length, 67);
});

test('without a recent notice, the first older notice starts at 18', async () => {
  const ids = await collect(fixture(40, [18, 30]), [5]);
  assert.equal(ids[17], 'notice-1');
  assert.equal(ids[29], 'notice-2');
});

test('short or empty ordinary streams append every remaining notice exactly once', async () => {
  for (const count of [0, 2, 5, 16]) {
    const rows = fixture(count);
    assert.deepEqual(
      await collect(rows, [1]),
      rows.map((row) => row.postId),
    );
  }
  assert.deepEqual(await collect([], [20]), []);
  const rows = fixture(5, []);
  assert.deepEqual(
    await collect(rows, [2]),
    rows.map((row) => row.postId),
  );
  assert.deepEqual(
    await collect(
      fixture(0),
      [3],
      new Set(['notice-1', 'notice-2', 'notice-3', 'notice-4']),
    ),
    [],
  );
});

test('all filtered ordinary rows and long deferred notice queues stay bounded and complete', async () => {
  const rows = fixture(
    50,
    Array.from({ length: 200 }, (_, i) => 6 + 12 * i),
  );
  const hidden = new Set(
    rows.filter((row) => !row.announcementSlot).map((row) => row.postId),
  );
  const ids = await collect(rows, [1, 20], hidden);
  assert.equal(ids.length, 200);
  assert.deepEqual(
    ids,
    rows.filter((row) => row.announcementSlot).map((row) => row.postId),
  );
});

test('official placement is only enabled for matching home recommendation feeds', () => {
  assert.equal(isHomeAnnouncementFeed({ surface: 'home' }), true);
  assert.equal(
    isHomeAnnouncementFeed({ surface: 'home', topic: 'crypto', type: 'post' }),
    true,
  );
  for (const args of [
    { surface: 'explore' },
    { surface: 'channel' },
    { surface: 'sidebar' },
    { surface: 'search' },
    { surface: 'home', sort: 'latest' },
    { surface: 'home', sort: 'popular' },
    { surface: 'home', type: 'signal' },
    { surface: 'home', type: 'recruitment' },
    { surface: 'home', openOnly: true },
    { surface: 'home', rewardOnly: true },
    { surface: 'home', keyword: 'btc' },
  ] as const)
    assert.equal(isHomeAnnouncementFeed(args), false);
});

test('new ranking cache keys are isolated while old cursor keys remain reconstructible', () => {
  const home = normalizedDiscoveryFilters({ surface: 'home' });
  assert.notEqual(discoverySnapshotKey(home), discoverySnapshotKey(home, 'public', true));
  for (const surface of ['explore', 'channel', 'sidebar', 'search'] as const) {
    const filters = normalizedDiscoveryFilters({ surface });
    assert.equal(
      discoverySnapshotKey(filters),
      discoverySnapshotKey(filters, 'public', true),
    );
  }
});

test('malformed or unbounded announcement counters are rejected', () => {
  const cursor = {
    v: 1 as const,
    snapshot: '12345678-1234-1234-1234-123456789abc',
    scope: 'viewer',
    position: 2,
    expires: 2000,
  };
  for (const announcements of [
    null,
    {},
    { position: -1, emitted: 1 },
    { position: 1, emitted: -1 },
    { position: 1.5, emitted: 1 },
    { position: 1, emitted: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    const encoded = Buffer.from(JSON.stringify({ ...cursor, announcements })).toString(
      'base64url',
    );
    assert.throws(() => decodeDiscoveryCursor(encoded, 'viewer', 1000), /INVALID/);
  }
  assert.throws(
    () =>
      decodeDiscoveryCursor(Buffer.from('null').toString('base64url'), 'viewer', 1000),
    /INVALID/,
  );
});
