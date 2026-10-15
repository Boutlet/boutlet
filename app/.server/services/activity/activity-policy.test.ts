import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';
import { Prisma } from '@prisma/client';

import { activityRowsSql, effectiveActivityRewardsSql } from './activity-policy';

let db: PGlite;
const now = new Date('2026-10-15T00:00:00Z');
before(async () => {
  db = new PGlite();
  await db.exec(`
  CREATE TABLE bout_actors(id text PRIMARY KEY, "userId" text);
  CREATE TABLE posts(id text PRIMARY KEY, "authorId" text, status text, "deletedAt" timestamptz, "updatedAt" timestamptz DEFAULT '2026-10-14');
  CREATE TABLE signals(id text PRIMARY KEY, "postId" text, "authorActorId" text, status text DEFAULT 'ACTIVE', "createdAt" timestamptz DEFAULT '2026-10-01');
  CREATE TABLE bounty_submissions(id text PRIMARY KEY, "seasonId" text, "latestVersion" int DEFAULT 1, status text DEFAULT 'SUBMITTED');
  CREATE TABLE bounty_submission_versions(id text PRIMARY KEY,"submissionId" text,"signalId" text,"authorActorId" text,version int,"submittedAt" timestamptz DEFAULT '2026-10-02');
  CREATE TABLE evaluation_decisions(id text PRIMARY KEY,"submissionVersionId" text,stage text,"publishedAt" timestamptz,"redactedAt" timestamptz);
  CREATE TABLE compose_draft_slots(id text PRIMARY KEY,"userId" text,kind text,"activePostId" text,"rewardContext" jsonb);
  CREATE TABLE bounties(id text PRIMARY KEY,"seasonId" text);
  CREATE TABLE season_participants(id text PRIMARY KEY,"seasonId" text,"responsibleActorId" text);
  CREATE TABLE bounty_allocations(id text PRIMARY KEY,"seasonId" text,"participantId" text,"bountyId" text,"contributionIdentityId" text);
  CREATE TABLE rewards(id text PRIMARY KEY,"seasonId" text,"finalizedAt" timestamptz DEFAULT '2026-10-10',"allocationId" text,"amountUnits" numeric(78,0),"beneficiaryActorId" text,"participantId" text,status text,"sourceKind" text,"contributionIdentityId" text);
  CREATE TABLE reward_adjustments(id text PRIMARY KEY,"rewardId" text,"deltaUnits" numeric(78,0),status text,kind text);
  CREATE TABLE reward_claims(id text PRIMARY KEY,"rewardId" text,environment text);
  `);
});
after(() => db.close());
beforeEach(async () => {
  await db.exec(`TRUNCATE bout_actors,posts,signals,bounty_submissions,bounty_submission_versions,evaluation_decisions,compose_draft_slots,bounties,season_participants,bounty_allocations,rewards,reward_adjustments,reward_claims;
  INSERT INTO bout_actors VALUES ('a','alice'),('b','bob');
  INSERT INTO bounties VALUES ('b0','s0'),('b1','s1');`);
});
async function query<T>(sql: Prisma.Sql) {
  return (await db.query<T>(sql.text, sql.values)).rows;
}
async function participation(id: string, owner = 'a', season: string | null = 's0') {
  await db.query(`INSERT INTO posts(id,"authorId",status) VALUES ($1,$2,'PUBLISHED')`, [
    id,
    owner === 'a' ? 'alice' : 'bob',
  ]);
  await db.query(`INSERT INTO signals(id,"postId","authorActorId") VALUES ($1,$1,$2)`, [
    id,
    owner,
  ]);
  if (season) {
    await db.query(`INSERT INTO bounty_submissions(id,"seasonId") VALUES ($1,$2)`, [
      id,
      season,
    ]);
    await db.query(
      `INSERT INTO bounty_submission_versions(id,"submissionId","signalId","authorActorId",version) VALUES ($1,$1,$1,$2,1)`,
      [id, owner],
    );
  }
}
async function rows(seasons = ['s0'], all = false) {
  return query<{ id: string; status: string; kind: string; updatedAt: Date }>(
    Prisma.sql`${activityRowsSql('alice', seasons, all, now)} SELECT * FROM activity_rows ORDER BY id`,
  );
}

test('season selection uses own recorded submissions, All includes free participation, and never another user', async () => {
  await participation('one');
  await participation('two', 'a', 's1');
  await participation('free', 'a', null);
  await participation('foreign', 'b');
  assert.deepEqual(
    (await rows()).map((r) => r.id),
    ['one'],
  );
  assert.deepEqual(
    (await rows(['s1'])).map((r) => r.id),
    ['two'],
  );
  assert.deepEqual(
    (await rows(['s0', 's1'], true)).map((r) => r.id),
    ['free', 'one', 'two'],
  );
});
test('drafts require own active draft slot and frozen bounty season, not current Bout membership', async () => {
  await db.exec(`INSERT INTO posts(id,"authorId",status) VALUES ('d0','alice','DRAFT'),('d1','alice','DRAFT'),('free','alice','DRAFT'),('published','alice','PUBLISHED'),('foreign','bob','DRAFT');
    INSERT INTO compose_draft_slots VALUES ('d0','alice','SIGNAL','d0','{"bountyId":"b0"}'),('d1','alice','SIGNAL','d1','{"bountyId":"b1"}'),('free','alice','SIGNAL','free',NULL),('published','alice','SIGNAL','published',NULL),('foreign','alice','SIGNAL','foreign',NULL),('other-kind','alice','MISSION_PROPOSAL','free',NULL);`);
  assert.deepEqual(
    (await rows()).map((r) => r.id),
    ['d0'],
  );
  assert.deepEqual(
    (await rows(['s0', 's1'], true)).map((r) => r.id),
    ['d0', 'd1', 'free'],
  );
});
test('only a published non-redacted FINAL decision for the latest version completes participation', async () => {
  await participation('one');
  await db.exec(
    `INSERT INTO evaluation_decisions VALUES ('private','one','FINAL',NULL,NULL),('prelim','one','PROVISIONAL','2026-10-03',NULL),('future','one','FINAL','2026-12-01',NULL),('redacted','one','FINAL','2026-10-03','2026-10-04');`,
  );
  assert.equal((await rows())[0].status, 'submitted');
  await db.exec(
    `INSERT INTO evaluation_decisions VALUES ('public','one','FINAL','2026-10-03',NULL);`,
  );
  assert.equal((await rows())[0].status, 'completed');
  await db.exec(
    `UPDATE bounty_submissions SET "latestVersion"=2,status='REVIEWING' WHERE id='one'; INSERT INTO bounty_submission_versions VALUES ('v2','one','one','a',2,'2026-10-04');`,
  );
  assert.equal((await rows())[0].status, 'reviewing');
  assert.equal(
    new Date((await rows())[0].updatedAt).toISOString(),
    '2026-10-04T00:00:00.000Z',
  );
});
test('most recent round governs status; old final and worker edits do not complete or reorder new submissions', async () => {
  await participation('one');
  await db.exec(
    `INSERT INTO evaluation_decisions VALUES ('done','one','FINAL','2026-10-03',NULL); INSERT INTO bounty_submissions VALUES ('next','s1',1,'SUBMITTED'); INSERT INTO bounty_submission_versions VALUES ('next','next','one','a',1,'2026-10-08'); UPDATE posts SET "updatedAt"='2026-10-14' WHERE id='one';`,
  );
  const row = (await rows(['s0', 's1'], true))[0];
  assert.equal(row.status, 'submitted');
  assert.equal(new Date(row.updatedAt).toISOString(), '2026-10-08T00:00:00.000Z');
  assert.equal((await rows(['s0']))[0].status, 'completed');
});
test('withdrawn, hidden, deleted and missing source signals remain historical inactive entries', async () => {
  for (const id of ['withdrawn', 'hidden', 'deleted', 'missing']) await participation(id);
  await db.exec(
    `UPDATE signals SET status='WITHDRAWN' WHERE id='withdrawn'; UPDATE signals SET status='HIDDEN' WHERE id='hidden'; UPDATE posts SET "deletedAt"='2026-10-03' WHERE id='deleted'; DELETE FROM posts WHERE id='missing';`,
  );
  assert((await rows()).every((r) => r.status === 'withdrawn'));
});
test('pagination count excludes drafts from submitted filter and remains full before LIMIT', async () => {
  for (let n = 0; n < 23; n++) await participation(`s${String(n).padStart(2, '0')}`);
  await db.exec(
    `INSERT INTO posts(id,"authorId",status) VALUES ('draft','alice','DRAFT'); INSERT INTO compose_draft_slots VALUES ('draft','alice','SIGNAL','draft','{"bountyId":"b0"}');`,
  );
  const sql = activityRowsSql('alice', ['s0'], false, now);
  const first = await query<{ id: string }>(
    Prisma.sql`${sql} SELECT id FROM activity_rows WHERE status <> 'draft' ORDER BY id LIMIT 20`,
  );
  const second = await query<{ id: string }>(
    Prisma.sql`${sql} SELECT id FROM activity_rows WHERE status <> 'draft' ORDER BY id LIMIT 20 OFFSET 20`,
  );
  assert.equal(first.length, 20);
  assert.equal(second.length, 3);
  assert.equal(new Set([...first, ...second].map((r) => r.id)).size, 23);
});
async function reward(
  id: string,
  owner = 'a',
  status = 'FINALIZED',
  source = 'CONTRIBUTION',
  season = 's0',
  amount = '900719925474099312345',
) {
  await db.query(`INSERT INTO season_participants VALUES ($1,$2,$3)`, [
    id,
    season,
    owner,
  ]);
  await db.query(`INSERT INTO bounty_allocations VALUES ($1,$2,$1,$3,$1)`, [
    id,
    season,
    season === 's0' ? 'b0' : 'b1',
  ]);
  await db.query(
    `INSERT INTO rewards(id,"seasonId","allocationId","amountUnits","beneficiaryActorId","participantId",status,"sourceKind","contributionIdentityId") VALUES ($1,$2,$1,$3,$4,$1,$5,$6,$1)`,
    [id, season, amount, owner, status, source],
  );
}
async function rewards(seasons = ['s0']) {
  return query<{ id: string; amount: string }>(
    Prisma.sql`${effectiveActivityRewardsSql('alice', seasons)} SELECT id, amount::text AS amount FROM effective_rewards WHERE amount >= 0 ORDER BY id`,
  );
}
test('ledger is own finalized contribution only; exact applied entitlement changes count once across payout environments', async () => {
  await reward('own');
  await reward('foreign', 'b');
  await reward('held', 'a', 'HELD');
  await reward('void', 'a', 'VOID');
  await reward('curation', 'a', 'FINALIZED', 'CURATION');
  await reward('other-season', 'a', 'FINALIZED', 'CONTRIBUTION', 's1');
  await db.exec(
    `INSERT INTO reward_adjustments VALUES ('applied','own',-345,'APPLIED','ENTITLEMENT'),('proposed','own',999,'PROPOSED','ENTITLEMENT'),('recovery','own',-1000,'APPLIED','RECOVERY_NOTE'); INSERT INTO reward_claims VALUES ('test','own','TESTNET'),('main','own','MAINNET');`,
  );
  assert.deepEqual(await rewards(), [{ id: 'own', amount: '900719925474099312000' }]);
});
test('net zero corrections stay visible and invalid season/participant/allocation attribution is excluded', async () => {
  await reward('zero', 'a', 'FINALIZED', 'CONTRIBUTION', 's0', '100');
  await reward('wrong-participant');
  await reward('wrong-identity');
  await reward('wrong-bounty');
  await db.exec(
    `INSERT INTO reward_adjustments VALUES ('zero-adj','zero',-100,'APPLIED','ENTITLEMENT'); UPDATE season_participants SET "responsibleActorId"='b' WHERE id='wrong-participant'; UPDATE bounty_allocations SET "contributionIdentityId"='different' WHERE id='wrong-identity'; UPDATE bounty_allocations SET "bountyId"='b1' WHERE id='wrong-bounty';`,
  );
  assert.deepEqual(await rewards(), [{ id: 'zero', amount: '0' }]);
});
