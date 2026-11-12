import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';

import type { DiscoveryPostsArgs } from './discovery.types';
import { buildDiscoveryCandidateSql } from './discovery-query';

const db = new PGlite();
before(async () => {
  await db.exec(`CREATE TABLE post_discovery_index (
  "postId" varchar PRIMARY KEY, "authorId" varchar, "boutId" varchar, "missionId" varchar,
  "publishedAt" timestamptz, "isEligible" boolean, "isPublic" boolean, role varchar,
  "channelId" varchar, "topicKeys" varchar[], "relatedAssets" varchar[], "reactionCount" int,
  "commentCount" int NOT NULL DEFAULT 0, "readCount" int NOT NULL DEFAULT 0, "viewCount" int NOT NULL DEFAULT 0,
  "recruitmentOpen" boolean,"hasBounty" boolean,"searchText" text,
  "recommendedScore" float,"popularScore" float,"recruitmentScore" float,"recruitmentCohort" int
 ); CREATE TABLE channels (id varchar, slug varchar);
 CREATE TABLE users (id varchar, handle varchar);
 CREATE TABLE posts (id varchar, "originalPostId" varchar);
 CREATE TABLE bouts ("rootPostId" varchar, "publicationOrigin" varchar);
 CREATE TABLE missions ("postId" varchar, "publicationOrigin" varchar);`);
  for (const [id, role, topic, asset, pub, score, cohort, author] of [
    ['one', 'POST', ['crypto'], 'BTC', true, 10, 0, 'a'],
    ['two', 'SIGNAL', ['ai'], 'AAPL', true, 6, 0, 'b'],
    ['stocks', 'POST', ['finance'], 'AAPL', true, 5, 0, 'c'],
    ['both', 'POST', ['crypto', 'finance'], 'ETH', true, 4, 0, 'd'],
    ['private', 'POST', ['crypto'], 'BTC', false, 99, 0, 'member'],
    ['bout-old', 'BOUT', ['crypto'], 'BTC', true, 100, 1, 'a'],
    ['mission-new', 'MISSION', ['crypto'], 'BTC', true, 1, 2, 'c'],
  ]) {
    await db.query(
      `INSERT INTO post_discovery_index ("postId","authorId","boutId","missionId","publishedAt","isEligible","isPublic",role,"channelId","topicKeys","relatedAssets","reactionCount","recruitmentOpen","hasBounty","searchText","recommendedScore","popularScore","recruitmentScore","recruitmentCohort") VALUES ($1,$2,NULL,NULL,NOW(),true,$3,$4,NULL,$5::varchar[],ARRAY[$6]::varchar[],1,true,true,'literal btc%_ token', $7,$7,$7,$8)`,
      [id, author, pub, role, topic, asset, score, cohort],
    );
  }
});
after(() => db.close());
async function read(
  args: DiscoveryPostsArgs,
  options: Parameters<typeof buildDiscoveryCandidateSql>[1] = {},
) {
  const sql = buildDiscoveryCandidateSql(args, options);
  return (await db.query<{ postId: string; ordinal: number }>(sql.text, sql.values)).rows;
}
test('real PostgreSQL-compatible topic/assets operators and mixed roles execute', async () => {
  const rows = await read({
    surface: 'explore',
    type: 'stories',
    topic: 'crypto',
    relatedAssets: ['BTC'],
  });
  assert.deepEqual(
    rows.map((row) => row.postId),
    ['one'],
  );
});
test('Explore browse and keyword search return each matching crypto or finance post once', async () => {
  for (const args of [
    { surface: 'explore', type: 'stories', topic: 'crypto-economy' },
    { surface: 'search', type: 'stories', topic: 'crypto-economy', keyword: 'btc%_' },
  ] as const) {
    const rows = await read(args);
    assert.deepEqual(rows.map((row) => row.postId).sort(), ['both', 'one', 'stocks']);
  }
});
test('public candidates omit private posts; authorized private pool includes them', async () => {
  assert.ok(!(await read({ surface: 'home' })).some((row) => row.postId === 'private'));
  assert.ok(
    (await read({ surface: 'home', userId: 'member' }, { privateChannels: [] })).some(
      (row) => row.postId === 'private',
    ),
  );
});
test('recruitment cohorts dominate score and ordinals are stable and contiguous', async () => {
  const rows = await read({ surface: 'explore', type: 'recruitment' });
  assert.deepEqual(
    rows.map((row) => row.postId),
    ['mission-new', 'bout-old'],
  );
  assert.deepEqual(
    rows.map((row) => row.ordinal),
    [1, 2],
  );
});
test('percent and underscore search remain literal substrings', async () => {
  assert.ok((await read({ surface: 'search', keyword: 'btc%_' })).length > 0);
  assert.equal((await read({ surface: 'search', keyword: 'btcXX' })).length, 0);
});
test('archive snapshots have no arbitrary top-N cutoff', async () => {
  await db.exec(
    `INSERT INTO post_discovery_index ("postId","authorId","boutId","missionId","publishedAt","isEligible","isPublic",role,"channelId","topicKeys","relatedAssets","reactionCount","recruitmentOpen","hasBounty","searchText","recommendedScore","popularScore","recruitmentScore","recruitmentCohort") SELECT 'archive-' || n, 'author-' || n, NULL,NULL,NOW(),true,true,'POST',NULL,'{society}'::varchar[],'{}'::varchar[],0,false,false,'archive',0,0,0,0 FROM generate_series(1,5010) n`,
  );
  const rows = await read({ surface: 'explore', topic: 'society' });
  assert.equal(rows.length, 5010);
  assert.equal(rows.at(-1)?.ordinal, 5010);
});

test('search admission preserves active cursors, purges only expired rows and reports capacity', async () => {
  const { checkDiscoverySnapshotCapacity, checkDiscoverySnapshotItemBudget } =
    await import('./discovery-snapshot.store');
  await db.exec(`CREATE TABLE post_discovery_snapshots (id varchar PRIMARY KEY, key varchar, "expiresAt" timestamptz, count integer DEFAULT 0);
    INSERT INTO post_discovery_snapshots (id,key,"expiresAt") VALUES ('active1','search:a',NOW()+interval '1 hour'),('active2','search:b',NOW()+interval '1 hour'),('expired','search:c',NOW()-interval '1 minute'),('feed','public',NOW()+interval '1 hour');`);
  // PGlite is single-session; actual advisory concurrency is verified against development PostgreSQL.
  const tx = {
    $queryRaw: async (sql: { text: string; values: unknown[] }) =>
      sql.text.includes('pg_advisory_xact_lock')
        ? [{ locked: 1 }]
        : (await db.query(sql.text, sql.values)).rows,
    $executeRaw: async (sql: { text: string; values: unknown[] }) =>
      (await db.query(sql.text, sql.values)).affectedRows,
  } as unknown as Parameters<typeof checkDiscoverySnapshotCapacity>[0];
  const previous = process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP;
  const previousTotal = process.env.DISCOVERY_SNAPSHOT_CAP;
  const previousItems = process.env.DISCOVERY_SNAPSHOT_ITEM_CAP;
  try {
    process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP = '2';
    await assert.rejects(
      () => checkDiscoverySnapshotCapacity(tx, 'search:new'),
      /DISCOVERY_BUSY/,
    );
    const rows = (
      await db.query<{ id: string }>(
        'SELECT id FROM post_discovery_snapshots ORDER BY id',
      )
    ).rows;
    assert.deepEqual(
      rows.map((row) => row.id),
      ['active1', 'active2', 'feed'],
    );
    process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP = '3';
    await checkDiscoverySnapshotCapacity(tx, 'search:new');
    process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP = '1';
    await checkDiscoverySnapshotCapacity(tx, 'public');
    process.env.DISCOVERY_SNAPSHOT_CAP = '3';
    await assert.rejects(
      () => checkDiscoverySnapshotCapacity(tx, 'public:new-asset-filter'),
      /DISCOVERY_BUSY/,
    );
    process.env.DISCOVERY_SNAPSHOT_ITEM_CAP = '10';
    await db.exec(`UPDATE post_discovery_snapshots SET count=3`);
    await checkDiscoverySnapshotItemBudget(tx, 1);
    await assert.rejects(() => checkDiscoverySnapshotItemBudget(tx, 2), /DISCOVERY_BUSY/);
    assert.equal(
      (await db.query('SELECT id FROM post_discovery_snapshots')).rows.length,
      3,
    );
  } finally {
    if (previousTotal === undefined) delete process.env.DISCOVERY_SNAPSHOT_CAP;
    else process.env.DISCOVERY_SNAPSHOT_CAP = previousTotal;
    if (previousItems === undefined) delete process.env.DISCOVERY_SNAPSHOT_ITEM_CAP;
    else process.env.DISCOVERY_SNAPSHOT_ITEM_CAP = previousItems;
    if (previous === undefined) delete process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP;
    else process.env.DISCOVERY_SEARCH_SNAPSHOT_CAP = previous;
  }
});
