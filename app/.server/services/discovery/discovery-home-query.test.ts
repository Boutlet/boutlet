import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  decodeDiscoveryCursor,
  discoverySnapshotKey,
  encodeDiscoveryCursor,
  normalizedDiscoveryFilters,
} from './discovery.core';
import { buildDiscoveryCandidateSql } from './discovery-query';

test('new home ranking has its own cache contract; channel/latest/search keys remain unchanged', () => {
  const home = normalizedDiscoveryFilters({ surface: 'home' });
  assert.notEqual(
    discoverySnapshotKey(home),
    discoverySnapshotKey(home, 'public', false, true, false),
  );
  for (const args of [
    { surface: 'channel' as const },
    { surface: 'home' as const, sort: 'latest' as const },
    { surface: 'search' as const, keyword: 'hello' },
  ]) {
    const filters = normalizedDiscoveryFilters(args);
    assert.equal(
      discoverySnapshotKey(filters),
      discoverySnapshotKey(filters, 'public', false, true, false),
    );
  }
});

test('home recommendation classifies exclusive role/fresh lanes after all filters; other surfaces keep old scores', () => {
  const home = buildDiscoveryCandidateSql({
    surface: 'home',
    type: 'signal',
    topic: 'ai',
  });
  assert.match(home.text, /homeAuthorRank/);
  assert.match(home.text, /homeAuthorCount/);
  assert.match(home.text, /fresh-signal/);
  assert.match(home.text, /POWER/);
  assert(home.values.includes('ai'));
  assert(
    home.values.some(
      (value) => Array.isArray(value) && value.length === 1 && value[0] === 'SIGNAL',
    ),
  );
  for (const args of [
    { surface: 'channel' as const },
    { surface: 'explore' as const },
    { surface: 'home' as const, sort: 'popular' as const },
    { surface: 'home' as const, sort: 'latest' as const },
  ]) {
    const query = buildDiscoveryCandidateSql(args);
    assert.doesNotMatch(query.text, /POWER|lane_order/);
    assert.match(query.text, /NULL::integer AS "homeAuthorRank"/);
  }
  assert.doesNotMatch(
    buildDiscoveryCandidateSql({ surface: 'home' }, { homeRecommended: false }).text,
    /lane_order/,
  );
});

test('compact home cursor is exclusive with legacy stream state and remains filter/viewer bound', () => {
  const base = {
    v: 1 as const,
    snapshot: '12345678-1234-1234-1234-123456789abc',
    scope: 'scope',
    position: 20,
    expires: 2000,
    homeRecommended: {
      v: 1 as const,
      checkpoint: '87654321-1234-1234-1234-123456789abc',
    },
  };
  const cursor = encodeDiscoveryCursor(base);
  assert(cursor.length < 500);
  assert.deepEqual(decodeDiscoveryCursor(cursor, 'scope', 1000), base);
  assert.throws(() => decodeDiscoveryCursor(cursor, 'other', 1000), /INVALID/);
  assert.throws(
    () =>
      decodeDiscoveryCursor(
        encodeDiscoveryCursor({ ...base, announcements: { position: 0, emitted: 0 } }),
        'scope',
        1000,
      ),
    /INVALID/,
  );
  for (const homeRecommended of [
    null,
    {},
    { v: 2, checkpoint: base.homeRecommended.checkpoint },
    { v: 1, checkpoint: 'not-a-key' },
  ])
    assert.throws(
      () =>
        decodeDiscoveryCursor(
          Buffer.from(JSON.stringify({ ...base, homeRecommended })).toString('base64url'),
          'scope',
          1000,
        ),
      /INVALID/,
    );
});
