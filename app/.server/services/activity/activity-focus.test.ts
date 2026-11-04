import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';
import { Prisma } from '@prisma/client';

import {
  ActivityTargetNotFoundError,
  findActivityFocus,
  locateActivityFocus,
} from './activity-focus';

const query = {
  season: null,
  tab: 'participation' as const,
  status: 'all' as const,
  page: 1,
};
test('notification targets require immutable beneficiary and matching historical participant, regardless of AGENT ownership changes', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE bout_actors (id text, "userId" text);
      CREATE TABLE bounty_submissions (id text, "seasonId" text, "latestVersion" integer, "participantId" text);
      CREATE TABLE season_participants (id text, "seasonId" text, "responsibleActorId" text);
      CREATE TABLE bounty_submission_versions (id text, "submissionId" text, version integer, "authorActorId" text, "signalId" text, "beneficiaryActorId" text, "participantId" text);
      CREATE TABLE signals (id text, "authorActorId" text);
      CREATE TABLE rewards (id text, "seasonId" text, "beneficiaryActorId" text, status text, "sourceKind" text);
      INSERT INTO bout_actors VALUES ('actor-a','alice'),('actor-b','bob'),('agent','agent-login');
      INSERT INTO bounty_submissions VALUES ('submission','season',2,'participant');
      INSERT INTO season_participants VALUES ('participant','season','actor-a');
      INSERT INTO signals VALUES ('signal','agent');
      INSERT INTO bounty_submission_versions VALUES ('v1','submission',1,'agent','signal','actor-b','participant'),('v2','submission',2,'agent','signal','actor-a','participant');
      INSERT INTO rewards VALUES ('reward','season','actor-a','FINALIZED','CONTRIBUTION'),('unfinalized','season','actor-a','PENDING','CONTRIBUTION');
    `);
    const tx = {
      $queryRaw: async (sql: Prisma.Sql) => (await db.query(sql.text, sql.values)).rows,
    } as any;
    assert.deepEqual(
      await findActivityFocus(tx, 'alice', { ...query, submissionId: 'submission' }),
      { seasonId: 'season', entryId: 'signal', submissionId: 'submission' },
    );
    await assert.rejects(
      findActivityFocus(tx, 'bob', { ...query, submissionId: 'submission' }),
      ActivityTargetNotFoundError,
    );
    assert.deepEqual(
      await findActivityFocus(tx, 'alice', { ...query, rewardId: 'reward' }),
      { seasonId: 'season', rewardId: 'reward' },
    );
    for (const [viewer, id] of [
      ['bob', 'reward'],
      ['alice', 'unfinalized'],
      ['alice', 'missing'],
    ])
      await assert.rejects(
        findActivityFocus(tx, viewer, { ...query, rewardId: id }),
        ActivityTargetNotFoundError,
      );
    await db.exec(`UPDATE signals SET "authorActorId" = 'actor-b'`);
    assert.equal(
      (await findActivityFocus(tx, 'alice', { ...query, submissionId: 'submission' }))
        ?.entryId,
      'signal',
    );
    await db.exec(`UPDATE season_participants SET "responsibleActorId" = 'actor-b'`);
    for (const viewer of ['alice', 'bob'])
      await assert.rejects(
        findActivityFocus(tx, viewer, { ...query, submissionId: 'submission' }),
        ActivityTargetNotFoundError,
      );
  } finally {
    await db.close();
  }
});

test('focus locates the actual current-status page and uses stable tie-breakers before filtering', async () => {
  const db = new PGlite();
  try {
    const tx = {
      $queryRaw: async (sql: Prisma.Sql) => (await db.query(sql.text, sql.values)).rows,
    } as any;
    // Thirty signals: target is 25th; a different-status row must not change its page.
    const rows = Array.from(
      { length: 30 },
      (_, index) =>
        Prisma.sql`(${`signal${String(index).padStart(2, '0')}`}, 'signal', 'completed', '2026-11-01'::timestamp)`,
    );
    const activitySql = Prisma.sql`WITH activity_rows(id,kind,status,"updatedAt") AS (VALUES ${Prisma.join(rows)}, ('other', 'signal', 'results', '2026-11-02'::timestamp))`;
    const rewardRows = Array.from(
      { length: 24 },
      (_, index) =>
        Prisma.sql`(${`r${String(index).padStart(2, '0')}`}, '2026-11-01'::timestamp, 5::numeric)`,
    );
    const rewardSql = Prisma.sql`WITH effective_rewards(id,"finalizedAt",amount) AS (VALUES ${Prisma.join(rewardRows)}, ('hidden','2026-11-01'::timestamp,-1::numeric))`;
    assert.deepEqual(
      await locateActivityFocus(
        tx,
        { seasonId: 'season', entryId: 'signal24' },
        activitySql,
        rewardSql,
      ),
      { tab: 'participation', status: 'completed', page: 2 },
    );
    assert.deepEqual(
      await locateActivityFocus(
        tx,
        { seasonId: 'season', entryId: 'other' },
        activitySql,
        rewardSql,
      ),
      { tab: 'participation', status: 'results', page: 1 },
    );
    assert.deepEqual(
      await locateActivityFocus(
        tx,
        { seasonId: 'season', rewardId: 'r23' },
        activitySql,
        rewardSql,
      ),
      { tab: 'rewards', status: 'all', page: 2 },
    );
    await assert.rejects(
      locateActivityFocus(
        tx,
        { seasonId: 'season', rewardId: 'hidden' },
        activitySql,
        rewardSql,
      ),
      ActivityTargetNotFoundError,
    );
  } finally {
    await db.close();
  }
});
