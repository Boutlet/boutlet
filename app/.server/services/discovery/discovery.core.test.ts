import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  decodeDiscoveryCursor,
  discoveryHash,
  discoverySnapshotKey,
  discoverySnapshotPolicy,
  encodeDiscoveryCursor,
  normalizedDiscoveryFilters,
} from './discovery.core';
import { buildDiscoveryCandidateSql } from './discovery-query';

test('shared filters ignore viewer/theme/page but separate sorts, roles and topics', () => {
  const a = normalizedDiscoveryFilters({
    surface: 'home',
    userId: 'a',
    theme: 'light',
    limit: 5,
    relatedAssets: ['ETH', 'BTC', 'BTC'],
  });
  const b = normalizedDiscoveryFilters({
    surface: 'home',
    userId: 'b',
    theme: 'dark',
    limit: 20,
    relatedAssets: ['BTC', 'ETH'],
  });
  assert.deepEqual(a, b);
  assert.notEqual(
    discoveryHash(a),
    discoveryHash(normalizedDiscoveryFilters({ surface: 'home', type: 'signal' })),
  );
  assert.notEqual(
    discoveryHash(a),
    discoveryHash(normalizedDiscoveryFilters({ surface: 'home', topic: 'crypto' })),
  );
});

test('cursor is bounded, versioned, filter/viewer bound and explicitly expires', () => {
  const cursor = {
    v: 1 as const,
    snapshot: '12345678-1234-1234-1234-123456789abc',
    scope: 'hash',
    position: 101,
    expires: 2000,
  };
  const encoded = encodeDiscoveryCursor(cursor);
  assert.deepEqual(decodeDiscoveryCursor(encoded, 'hash', 1000), cursor);
  assert.throws(() => decodeDiscoveryCursor(encoded, 'different', 1000), /INVALID/);
  assert.throws(() => decodeDiscoveryCursor(encoded, 'hash', 2000), /EXPIRED/);
  assert.throws(() => decodeDiscoveryCursor('a'.repeat(1501), 'hash', 1000), /INVALID/);
  assert.throws(
    () =>
      decodeDiscoveryCursor(
        encodeDiscoveryCursor({ ...cursor, position: -1 }),
        'hash',
        1000,
      ),
    /INVALID/,
  );
});

test('topic and asset SQL uses indexed varchar array operators, not incompatible text arrays', () => {
  const query = buildDiscoveryCandidateSql({
    surface: 'explore',
    topic: 'crypto',
    relatedAssets: ['BTC'],
    type: 'stories',
  });
  assert.match(query.text, /"topicKeys" @> ARRAY\[\$\d+\]::varchar\[\]/);
  assert.match(query.text, /"relatedAssets" && \$\d+::varchar\[\]/);
  assert.ok(query.values.includes('crypto'));
  assert.ok(query.values.some((value) => Array.isArray(value) && value.includes('BTC')));
});

test('search input is a literal parameter, including percent, underscore and SQL injection text', () => {
  const text = "BTC%_'; DROP TABLE posts;--";
  const query = buildDiscoveryCandidateSql({ surface: 'search', keyword: text });
  assert.ok(!query.text.includes('DROP TABLE'));
  assert.ok(
    query.values.some((value) => typeof value === 'string' && value.includes('\\%\\_')),
  );
});

test('recruitment uses cohort then weighted score; latest uses real publication order', () => {
  assert.match(
    buildDiscoveryCandidateSql({ surface: 'explore', type: 'recruitment' }).text,
    /ORDER BY cohort DESC/,
  );
  assert.match(
    buildDiscoveryCandidateSql({ surface: 'home', sort: 'latest' }).text,
    /ORDER BY "publishedAt" DESC, "postId" ASC/,
  );
});

test('connected candidates are restricted before snapshot ranking, and no archive top-N truncation exists', () => {
  const query = buildDiscoveryCandidateSql(
    { surface: 'sidebar', connectedToPostId: 'source' },
    { connectedTarget: { postId: 'source', boutId: 'bout', missionId: null } },
  );
  assert.match(query.text, /originalPostId/);
  assert.match(query.text, /IS NOT DISTINCT FROM/);
  assert.ok(query.values.includes('source'));
  assert.doesNotMatch(query.text, /LIMIT/);
});

test('search cache keys have bounded lifetime and configurable safe admission limits', () => {
  const filters = normalizedDiscoveryFilters({ surface: 'search', keyword: 'BTC' });
  const key = discoverySnapshotKey(filters);
  assert.ok(key.startsWith('search:'));
  assert.equal(discoverySnapshotPolicy(key, {}).ttlMs, 300000);
  assert.equal(discoverySnapshotPolicy(key, {}).capacity, 256);
  assert.equal(discoverySnapshotPolicy(key, {}).totalCapacity, 8192);
  assert.equal(discoverySnapshotPolicy(key, {}).itemCapacity, 10000000);
  assert.equal(
    discoverySnapshotPolicy(key, { DISCOVERY_SEARCH_SNAPSHOT_CAP: '2' }).capacity,
    2,
  );
  assert.equal(
    discoverySnapshotPolicy(key, {
      DISCOVERY_SEARCH_SNAPSHOT_CAP: '0',
      DISCOVERY_SEARCH_SNAPSHOT_TTL_MS: 'NaN',
    }).capacity,
    256,
  );
  const ordinary = discoverySnapshotKey(normalizedDiscoveryFilters({ surface: 'home' }));
  assert.ok(!ordinary.startsWith('search:'));
  assert.equal(discoverySnapshotPolicy(ordinary, {}).ttlMs, 1800000);
});
