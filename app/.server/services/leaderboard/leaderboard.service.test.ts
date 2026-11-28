import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, it } from 'node:test';

import { PGlite } from '@electric-sql/pglite';
import { Prisma } from '@prisma/client';
import ts from 'typescript';

import type { LeaderboardQuery } from '~/lib/leaderboard/types';

import { activityReviewedRewardsSql } from '../activity/activity-policy';
import { reviewedRewardProjectionSql } from '../rewards/reviewed-reward-projection';

const now = new Date('2026-10-15T00:00:00Z');
let db: PGlite;
const profiles = new Map<string, any>();
const calls: string[] = [];
let lastRankingSql: Prisma.Sql;

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE seasons (id text PRIMARY KEY, slug text, title text, status text,
      ordinal int, "unitSymbol" text, "unitDecimals" int, "startsAt" timestamptz,
      "submissionsEndAt" timestamptz, "reviewsEndAt" timestamptz DEFAULT '2026-11-02Z',
      "budgetUnits" numeric(78,0) DEFAULT 1000000000000000000000000000000000000000000,
      "publishedAt" timestamptz, i18n jsonb, "lastEditedAt" timestamptz, "lastLocalizedAt" timestamptz);
    CREATE TABLE users (id text PRIMARY KEY, kind text DEFAULT 'HUMAN', role text DEFAULT 'USER',
      "isActive" boolean DEFAULT true, "deletedAt" timestamptz,
      "createdAt" timestamptz DEFAULT '2026-01-01Z', extra jsonb);
    CREATE TABLE bout_actors (id text PRIMARY KEY, "userId" text, kind text DEFAULT 'HUMAN',
      "isActive" boolean DEFAULT true, "deactivatedAt" timestamptz, affiliation text DEFAULT 'INDEPENDENT');
    CREATE TABLE season_participants (id text PRIMARY KEY, "seasonId" text, "responsibleActorId" text,
      "eligibilityStatus" text DEFAULT 'ELIGIBLE', "policyVersionId" text,
      "participationBasis" text DEFAULT 'OPEN_POLICY', "termsHash" text, "termsAcceptedAt" timestamptz);
    CREATE TABLE bounties (id text PRIMARY KEY, "seasonId" text, "boutId" text,
      status text DEFAULT 'REVIEWING', "submissionsCloseAt" timestamptz DEFAULT '2026-10-13Z',
      "reviewsCloseAt" timestamptz DEFAULT '2026-10-14Z', "budgetUnits" numeric(78,0) DEFAULT 1000,
      "authorBudgetUnits" numeric(78,0) DEFAULT 1000, "maxAwardUnits" numeric(78,0) DEFAULT 100,
      "activePolicyVersionId" text, "missionId" text, kind text DEFAULT 'OFFICIAL',
      "fundingKind" text DEFAULT 'PLATFORM_MINT', "awardEnvironment" text DEFAULT 'MAINNET',
      "curationEnabled" boolean DEFAULT false, "curatorShareBps" int DEFAULT 0,
      "curatorBudgetUnits" numeric(78,0) DEFAULT 0);
    CREATE TABLE bounty_allocations (id text PRIMARY KEY, "seasonId" text, "participantId" text, "bountyId" text,
      "submissionId" text, "contributionIdentityId" text);
    CREATE TABLE season_policy_versions (id text PRIMARY KEY, "seasonId" text,
      "publishedAt" timestamptz DEFAULT '2026-09-01Z', "participantCapUnits" numeric(78,0),
      "eligibilityRules" jsonb DEFAULT '{}', "termsHash" text DEFAULT 'terms',
      "supportCurationEnabled" boolean DEFAULT false, "userFundedBountiesEnabled" boolean DEFAULT false,
      "officialCuratorShareBps" int DEFAULT 0);
    CREATE TABLE bounty_policy_versions (id text PRIMARY KEY, "bountyId" text, "seasonId" text,
      "seasonPolicyVersionId" text, "policyHash" text DEFAULT 'hash',
      "publishedAt" timestamptz DEFAULT '2026-10-01Z', "formulaVersion" text DEFAULT 'score-pro-rata-v1',
      "minimumScoreBps" int DEFAULT 6000, "outcomeUse" text DEFAULT 'NONE',
      "requireEventCommitment" boolean DEFAULT false, "eligibilityRules" jsonb DEFAULT '{}',
      "budgetUnitsSnapshot" numeric(78,0) DEFAULT 1000, "authorBudgetUnitsSnapshot" numeric(78,0) DEFAULT 1000,
      "maxAwardUnitsSnapshot" numeric(78,0) DEFAULT 100, "curatorBudgetUnitsSnapshot" numeric(78,0) DEFAULT 0,
      "curationEnabledSnapshot" boolean DEFAULT false, "curatorShareBpsSnapshot" int DEFAULT 0,
      "fundingKindSnapshot" text DEFAULT 'PLATFORM_MINT', "awardEnvironmentSnapshot" text DEFAULT 'MAINNET',
      "missionIdSnapshot" text);
    ALTER TABLE bounty_policy_versions ADD COLUMN "choiceVersionId" text, ADD COLUMN "choiceOwnerKeySnapshot" text, ADD COLUMN "choiceSpecHashSnapshot" text, ADD COLUMN "choiceRewardPolicy" jsonb;
    CREATE TABLE mission_choice_versions (id text PRIMARY KEY, "ownerKey" text, "configHash" text,"publishedAt" timestamptz);
    CREATE TABLE mission_choice_options (id text PRIMARY KEY,"choiceVersionId" text,key text);
    CREATE TABLE mission_choice_resolutions (id text PRIMARY KEY,"choiceVersionId" text,version int,status text,outcome text,"publishedAt" timestamptz,"invalidatedAt" timestamptz,"resolvedChoiceKeySnapshot" text);
    CREATE TABLE bounty_submissions (id text PRIMARY KEY, "bountyId" text, "seasonId" text,
      "boutId" text, "participantId" text, status text DEFAULT 'PROVISIONAL', "latestVersion" int DEFAULT 1,
      "withdrawnAt" timestamptz, "submittedAt" timestamptz DEFAULT '2026-10-12Z');
    CREATE TABLE bounty_submission_versions (id text PRIMARY KEY, "submissionId" text, version int DEFAULT 1,
      "policyVersionId" text, "policyHashSnapshot" text DEFAULT 'hash', "acceptedPolicyHash" text,
      "missionIdSnapshot" text, "signalRevisionId" text, "authorActorId" text, "beneficiaryActorId" text,
      "ownershipId" text, "submittedAt" timestamptz DEFAULT '2026-10-12Z');
    CREATE TABLE evaluation_decisions (id text PRIMARY KEY, "submissionId" text, version int DEFAULT 1,
      "submissionVersionId" text, "evaluatedSignalRevisionId" text, stage text DEFAULT 'PROVISIONAL',
      verdict text DEFAULT 'ACCEPTED', "publishedAt" timestamptz DEFAULT '2026-10-14Z',
      "redactedAt" timestamptz, "contributionIdentityId" text, "scoreBps" int DEFAULT 8000,
      "proposedAwardUnits" numeric(78,0), "appealDeadlineAt" timestamptz DEFAULT '2026-10-18Z');
    CREATE TABLE contribution_identities (id text PRIMARY KEY, status text DEFAULT 'CONFIRMED',
      "mergedIntoId" text, "redactedAt" timestamptz, "originRevisionId" text);
    CREATE TABLE signal_revisions (id text PRIMARY KEY, "redactedAt" timestamptz,"choiceVersionId" text,"choiceOwnerKeySnapshot" text,"choiceSpecHashSnapshot" text,"selectedChoiceOptionId" text,"selectedChoiceKeySnapshot" text);
    CREATE TABLE bounty_settlements (id text PRIMARY KEY, "bountyId" text);
    CREATE TABLE bout_actor_ownerships (id text PRIMARY KEY, "agentActorId" text, "responsibleActorId" text, status text DEFAULT 'ACCEPTED',
      "acceptedAt" timestamptz DEFAULT '2026-10-01Z', "effectiveFrom" timestamptz DEFAULT '2026-10-01Z',
      "effectiveUntil" timestamptz);
    CREATE TABLE rewards (id text PRIMARY KEY, "seasonId" text, "participantId" text,
      "beneficiaryActorId" text, "allocationId" text, "contributionIdentityId" text,
      "amountUnits" numeric(78, 0), status text DEFAULT 'FINALIZED', "sourceKind" text DEFAULT 'CONTRIBUTION');
    CREATE TABLE reward_adjustments (id text PRIMARY KEY, "rewardId" text,
      "deltaUnits" numeric(78, 0), status text DEFAULT 'APPLIED', kind text DEFAULT 'ENTITLEMENT');
    CREATE TABLE reward_claims (id text PRIMARY KEY, "rewardId" text, environment text);
  `);
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.exec(
    'TRUNCATE mission_choice_versions,mission_choice_options,mission_choice_resolutions,seasons, users, bout_actors, season_participants, bounties, bounty_allocations, rewards, reward_adjustments, reward_claims, season_policy_versions, bounty_policy_versions, bounty_submissions, bounty_submission_versions, evaluation_decisions, contribution_identities, signal_revisions, bounty_settlements, bout_actor_ownerships',
  );
  profiles.clear();
  calls.length = 0;
  await season('s0', 0, 'ACTIVE');
  await db.exec(
    `INSERT INTO season_policy_versions (id, "seasonId") VALUES ('policy-s0','s0')`,
  );
});

async function season(id: string, ordinal: number, status: string, published = true) {
  await db.query(
    `INSERT INTO seasons (id, slug, title, status, ordinal, "unitSymbol", "unitDecimals", "startsAt", "submissionsEndAt", "publishedAt") VALUES ($1, $1, $1, $2, $3, 'BOUT', 6, $4, $5, $6)`,
    [
      id,
      status,
      ordinal,
      new Date('2026-10-01Z'),
      new Date('2026-11-01Z'),
      published ? new Date('2026-09-01Z') : null,
    ],
  );
}

async function person(
  id: string,
  options: {
    affiliation?: string;
    active?: boolean;
    actorKind?: string;
    role?: string;
    deleted?: boolean;
  } = {},
) {
  await db.query(
    `INSERT INTO users (id, role, "isActive", "deletedAt") VALUES ($1, $2, $3, $4)`,
    [id, options.role ?? 'USER', options.active ?? true, options.deleted ? now : null],
  );
  await db.query(
    `INSERT INTO bout_actors (id, "userId", kind, affiliation) VALUES ($1, $2, $3, $4)`,
    [
      `actor-${id}`,
      id,
      options.actorKind ?? 'HUMAN',
      options.affiliation ?? 'INDEPENDENT',
    ],
  );
  profiles.set(id, {
    id,
    handle: id,
    displayName: `Name ${id}`,
    currentAvatar: null,
    email: 'private@example.test',
  });
}

async function reward(
  id: string,
  user: string,
  amount: string,
  options: {
    seasonId?: string;
    boutId?: string;
    identity?: string;
    status?: string;
    source?: string;
    actorId?: string;
  } = {},
) {
  const sid = options.seasonId ?? 's0',
    participant = `${sid}-${user}`,
    actor = options.actorId ?? `actor-${user}`;
  await db.query(
    `INSERT INTO season_participants (id, "seasonId", "responsibleActorId") VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
    [participant, sid, actor],
  );
  await db.query('INSERT INTO bounties (id,"seasonId","boutId") VALUES ($1,$2,$3)', [
    `bounty-${id}`,
    sid,
    options.boutId ?? 'bout-one',
  ]);
  await db.query(
    'INSERT INTO bounty_allocations (id,"seasonId","participantId","bountyId") VALUES ($1,$2,$3,$4)',
    [`allocation-${id}`, sid, participant, `bounty-${id}`],
  );
  await db.query(
    `INSERT INTO rewards (id,"seasonId","participantId","beneficiaryActorId","allocationId","contributionIdentityId","amountUnits",status,"sourceKind") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      id,
      sid,
      participant,
      actor,
      `allocation-${id}`,
      options.identity ?? `identity-${id}`,
      amount,
      options.status ?? 'FINALIZED',
      options.source ?? 'CONTRIBUTION',
    ],
  );
}

async function adjustment(
  id: string,
  rewardId: string,
  amount: string,
  kind = 'ENTITLEMENT',
  status = 'APPLIED',
) {
  await db.query('INSERT INTO reward_adjustments VALUES ($1,$2,$3,$4,$5)', [
    id,
    rewardId,
    amount,
    status,
    kind,
  ]);
}

/** Real relational review fixtures: no Reward/Allocation exists until settlement. */
async function reviewedSubmission(
  id: string,
  user: string,
  options: {
    bountyId?: string;
    identity?: string;
    amount?: string | null;
    score?: number;
    stage?: string;
    verdict?: string;
    seasonId?: string;
  } = {},
) {
  const sid = options.seasonId ?? 's0';
  const bounty = options.bountyId ?? `round-${id}`;
  const policy = `policy-${bounty}`;
  const participant = `${sid}-${user}`;
  const revision = `revision-${id}`;
  const identity = options.identity ?? `identity-${id}`;
  await db.query(
    `INSERT INTO season_participants (id,"seasonId","responsibleActorId","policyVersionId")
     VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [participant, sid, `actor-${user}`, `policy-${sid}`],
  );
  await db.query(
    `INSERT INTO bounties (id,"seasonId","boutId","activePolicyVersionId")
     VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [bounty, sid, `bout-${bounty}`, policy],
  );
  await db.query(
    `INSERT INTO bounty_policy_versions (id,"bountyId","seasonId","seasonPolicyVersionId")
     VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [policy, bounty, sid, `policy-${sid}`],
  );
  await db.query(
    `INSERT INTO bounty_submissions (id,"bountyId","seasonId","boutId","participantId")
     VALUES ($1,$2,$3,$4,$5)`,
    [id, bounty, sid, `bout-${bounty}`, participant],
  );
  await db.query('INSERT INTO signal_revisions (id) VALUES ($1)', [revision]);
  await db.query(
    'INSERT INTO contribution_identities (id,"originRevisionId") VALUES ($1,$2) ON CONFLICT DO NOTHING',
    [identity, revision],
  );
  await db.query(
    `INSERT INTO bounty_submission_versions (id,"submissionId","policyVersionId","signalRevisionId","authorActorId","beneficiaryActorId")
     VALUES ($1,$2,$3,$4,$5,$5)`,
    [`version-${id}`, id, policy, revision, `actor-${user}`],
  );
  await db.query(
    `INSERT INTO evaluation_decisions (id,"submissionId","submissionVersionId","evaluatedSignalRevisionId","contributionIdentityId","scoreBps","proposedAwardUnits",stage,verdict)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      `decision-${id}`,
      id,
      `version-${id}`,
      revision,
      identity,
      options.score ?? 8000,
      options.amount === undefined ? '80' : options.amount,
      options.stage ?? 'PROVISIONAL',
      options.verdict ?? 'ACCEPTED',
    ],
  );
}

function fixture() {
  const tx = {
    season: {
      findMany: async (args: any) => {
        calls.push('seasons');
        assert.deepEqual(args.where.status.in, [
          'SCHEDULED',
          'ACTIVE',
          'REVIEWING',
          'FINALIZED',
          'ARCHIVED',
        ]);
        assert.equal(args.where.policies.some.publishedAt.lte, now);
        const result = await db.query<any>(
          `SELECT id, slug, title, status, "unitSymbol", "unitDecimals", "startsAt", "submissionsEndAt", i18n, "lastEditedAt", "lastLocalizedAt"
        FROM seasons WHERE status = ANY($1) AND "publishedAt" <= $2 ORDER BY ordinal DESC, id ASC`,
          [args.where.status.in, now],
        );
        return result.rows.map((row) => ({
          ...row,
          startsAt: new Date(row.startsAt),
          submissionsEndAt: new Date(row.submissionsEndAt),
          lastEditedAt: row.lastEditedAt ? new Date(row.lastEditedAt) : null,
          lastLocalizedAt: row.lastLocalizedAt ? new Date(row.lastLocalizedAt) : null,
        }));
      },
    },
    $queryRaw: async (query: Prisma.Sql) => {
      calls.push('ranking');
      lastRankingSql = query;
      return (await db.query(query.text, query.values)).rows;
    },
    user: {
      findMany: async (args: any) => {
        calls.push('profiles');
        assert.ok(
          args.where.id.in.length <= 26,
          'only page and current-user profiles are loaded',
        );
        assert.equal(args.select.currentAvatar.select.file.select.nsfwStatus, true);
        return args.where.id.in.map((id: string) => profiles.get(id));
      },
    },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./leaderboard.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as typeof import('./leaderboard.service') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      if (name === '@prisma/client') return { Prisma };
      if (name === '~/.server/services/rewards/reviewed-reward-projection')
        return { reviewedRewardProjectionSql };
      assert.equal(name, '~/.server/db/prisma/prisma');
      return {
        prisma: {
          $transaction: async (
            run: (value: any) => Promise<unknown>,
            options: unknown,
          ) => {
            assert.deepEqual(options, { isolationLevel: 'RepeatableRead' });
            calls.push('transaction');
            await db.exec('BEGIN ISOLATION LEVEL REPEATABLE READ');
            try {
              const result = await run(tx);
              await db.exec('COMMIT');
              return result;
            } catch (error) {
              await db.exec('ROLLBACK');
              throw error;
            }
          },
        },
      };
    },
    module,
    module.exports,
  );
  return module.exports;
}

function load(viewerId: string | null = null, query: Partial<LeaderboardQuery> = {}) {
  return fixture().loadLeaderboardData({
    scope: { viewerId, language: 'ko' },
    query: { season: null, view: 'all', page: 1, ...query },
    signal: new AbortController().signal,
    now,
  });
}

it('calculates exact adjusted amounts, competition ranks and distinct contribution/Bout counts in PostgreSQL', async () => {
  for (const id of ['a', 'b', 'c']) await person(id);
  const big = '900719925474099312345678901234567890';
  await reward('a1', 'a', big);
  await reward('a2', 'a', '50');
  await reward('a3', 'a', '50', { boutId: 'bout-two' });
  await adjustment('a-plus', 'a1', '10');
  await adjustment('a-minus', 'a1', '-10');
  await reward('b1', 'b', (BigInt(big) + 100n).toString());
  await reward('c1', 'c', '1');
  const result = await load('b');
  assert.deepEqual(
    result.entries.map((row) => [row.user.id, row.rank, row.position, row.tied]),
    [
      ['a', 1, 1, true],
      ['b', 1, 2, true],
      ['c', 3, 3, false],
    ],
  );
  assert.equal(result.entries[0].amountUnits, (BigInt(big) + 100n).toString());
  assert.equal(result.entries[0].contributionCount, 3);
  assert.equal(result.entries[0].boutCount, 2);
  assert.deepEqual(result.myEntry, result.entries[1]);
  assert.equal(result.totalParticipants, 3);
  assert.equal(JSON.stringify(result).includes('private@example.test'), false);
  assert.equal(JSON.stringify(result).includes('actor-a'), false);
});

it('includes only positive effective finalized contribution rights and applied entitlement adjustments', async () => {
  await person('a');
  await person('zero');
  await person('negative');
  await reward('good', 'a', '100');
  await reward('held', 'a', '900', { status: 'HELD' });
  await reward('void', 'a', '900', { status: 'VOID' });
  await reward('curation', 'a', '900', { source: 'CURATION' });
  await reward('manual', 'a', '900', { source: 'MANUAL_CREDIT' });
  await reward('zero', 'zero', '100');
  await reward('negative', 'negative', '100');
  await adjustment('real', 'good', '-1');
  await adjustment('proposed', 'good', '500', 'ENTITLEMENT', 'PROPOSED');
  await adjustment('rejected', 'good', '500', 'ENTITLEMENT', 'REJECTED');
  await adjustment('recovery', 'good', '500', 'RECOVERY_NOTE');
  await adjustment('zeroed', 'zero', '-100');
  await adjustment('overdrawn', 'negative', '-101');
  await db.query('INSERT INTO reward_claims VALUES ($1,$2,$3), ($4,$2,$5)', [
    'main',
    'good',
    'MAINNET',
    'test',
    'TESTNET',
  ]);
  const result = await load('zero');
  assert.equal(result.totalParticipants, 1);
  assert.equal(result.entries[0].amountUnits, '99');
  assert.equal(result.entries[0].contributionCount, 1);
  assert.equal(result.myEntry, null);
});

it('includes published provisional approvals after review close without waiting for appeals or settlement', async () => {
  await person('provisioned');
  await db.exec(
    `UPDATE users SET extra = '{"provisioned":true}' WHERE id = 'provisioned'`,
  );
  await reviewedSubmission('approved', 'provisioned');
  await db.exec(`UPDATE season_participants SET "eligibilityStatus" = 'PENDING'`);
  const result = await load('provisioned');
  assert.equal(result.myEntry?.amountUnits, '80');
  assert.equal(result.myEntry?.rank, 1);
  assert.equal(result.myEntry?.contributionCount, 1);
  assert.equal(result.myEntry?.boutCount, 1);
  assert.equal((await db.query('SELECT * FROM rewards')).rows.length, 0);
  assert.equal((await db.query('SELECT * FROM bounty_allocations')).rows.length, 0);
});

it('uses the exact review/submission boundaries even when OPEN status has not advanced', async () => {
  await person('a');
  await reviewedSubmission('approved', 'a');
  await db.query('UPDATE bounties SET status = $1, "reviewsCloseAt" = $2', ['OPEN', now]);
  assert.equal((await load()).entries[0].amountUnits, '80');
  await db.query('UPDATE bounties SET "reviewsCloseAt" = $1', [
    new Date(now.getTime() + 1),
  ]);
  assert.equal((await load()).totalParticipants, 0);
  await db.query('UPDATE bounties SET "reviewsCloseAt" = $1, "submissionsCloseAt" = $2', [
    now,
    new Date(now.getTime() + 1),
  ]);
  assert.equal((await load()).totalParticipants, 0);
  await db.query('UPDATE bounties SET "submissionsCloseAt" = $1', [now]);
  assert.equal((await load()).totalParticipants, 1);
  for (const status of ['DRAFT', 'CANCELED']) {
    await db.query('UPDATE bounties SET status = $1', [status]);
    assert.equal((await load()).totalParticipants, 0);
  }
});

it('retains an approval during an appeal and replaces it with the latest reviewed result', async () => {
  await person('a');
  await reviewedSubmission('approved', 'a');
  await db.exec(`UPDATE bounty_submissions SET status = 'APPEALED'`);
  assert.equal((await load()).entries[0].amountUnits, '80');
  await db.exec(`INSERT INTO evaluation_decisions (id,"submissionId",version,"submissionVersionId","evaluatedSignalRevisionId","contributionIdentityId","proposedAwardUnits",stage)
    VALUES ('appeal-final','approved',2,'version-approved','revision-approved','identity-approved',50,'FINAL')`);
  assert.equal((await load()).entries[0].amountUnits, '50');
  await db.exec(
    `UPDATE evaluation_decisions SET verdict = 'REJECTED' WHERE id = 'appeal-final'`,
  );
  assert.equal(
    (await load()).totalParticipants,
    0,
    'never fall back to an obsolete accepted decision',
  );
});

it('excludes unapproved, stale, redacted, withdrawn, invalid identity and explicitly excluded pending awards', async () => {
  await person('a');
  await reviewedSubmission('approved', 'a');
  const mutations = [
    [
      `UPDATE evaluation_decisions SET "publishedAt" = NULL`,
      `UPDATE evaluation_decisions SET "publishedAt" = '2026-10-14Z'`,
    ],
    [
      `UPDATE evaluation_decisions SET "publishedAt" = '2026-10-16Z'`,
      `UPDATE evaluation_decisions SET "publishedAt" = '2026-10-14Z'`,
    ],
    [
      `UPDATE evaluation_decisions SET verdict = 'MANUAL_REVIEW'`,
      `UPDATE evaluation_decisions SET verdict = 'ACCEPTED'`,
    ],
    [
      `UPDATE evaluation_decisions SET "redactedAt" = '2026-10-14Z'`,
      `UPDATE evaluation_decisions SET "redactedAt" = NULL`,
    ],
    [
      `UPDATE bounty_submissions SET "latestVersion" = 2`,
      `UPDATE bounty_submissions SET "latestVersion" = 1`,
    ],
    [
      `UPDATE bounty_submission_versions SET "policyHashSnapshot" = 'stale'`,
      `UPDATE bounty_submission_versions SET "policyHashSnapshot" = 'hash'`,
    ],
    [
      `UPDATE bounty_submissions SET status = 'WITHDRAWN'`,
      `UPDATE bounty_submissions SET status = 'PROVISIONAL'`,
    ],
    [
      `UPDATE bounty_submissions SET "withdrawnAt" = '2026-10-14Z'`,
      `UPDATE bounty_submissions SET "withdrawnAt" = NULL`,
    ],
    [
      `UPDATE signal_revisions SET "redactedAt" = '2026-10-14Z'`,
      `UPDATE signal_revisions SET "redactedAt" = NULL`,
    ],
    [
      `UPDATE contribution_identities SET status = 'PENDING'`,
      `UPDATE contribution_identities SET status = 'CONFIRMED'`,
    ],
    [
      `UPDATE contribution_identities SET "redactedAt" = '2026-10-14Z'`,
      `UPDATE contribution_identities SET "redactedAt" = NULL`,
    ],
    [
      `UPDATE contribution_identities SET "originRevisionId" = 'other'`,
      `UPDATE contribution_identities SET "originRevisionId" = 'revision-approved'`,
    ],
    [
      `UPDATE season_participants SET "eligibilityStatus" = 'SUSPENDED'`,
      `UPDATE season_participants SET "eligibilityStatus" = 'ELIGIBLE'`,
    ],
    [
      `UPDATE season_participants SET "eligibilityStatus" = 'EXCLUDED'`,
      `UPDATE season_participants SET "eligibilityStatus" = 'ELIGIBLE'`,
    ],
    [
      `UPDATE bout_actors SET "isActive" = false`,
      `UPDATE bout_actors SET "isActive" = true`,
    ],
    [`UPDATE users SET "isActive" = false`, `UPDATE users SET "isActive" = true`],
    [
      `UPDATE bounty_policy_versions SET "publishedAt" = NULL`,
      `UPDATE bounty_policy_versions SET "publishedAt" = '2026-10-01Z'`,
    ],
  ];
  for (const [mutate, restore] of mutations) {
    await db.exec(mutate);
    assert.equal((await load()).totalParticipants, 0, mutate);
    await db.exec(restore);
    assert.equal((await load()).totalParticipants, 1, restore);
  }
});

it('applies reviewed amounts, legacy score fallback, thresholds and exact budget proration', async () => {
  for (const id of ['a', 'b', 'c', 'd']) await person(id);
  await reviewedSubmission('a', 'a', { bountyId: 'round', amount: '100' });
  await reviewedSubmission('b', 'b', { bountyId: 'round', amount: null, score: 8000 });
  await reviewedSubmission('c', 'c', { bountyId: 'round', amount: '0' });
  await reviewedSubmission('d', 'd', { bountyId: 'round', amount: '100', score: 5999 });
  await db.exec(`UPDATE bounties SET "budgetUnits"=101,"authorBudgetUnits"=101;
    UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=101,"authorBudgetUnitsSnapshot"=101`);
  assert.deepEqual(
    (await load()).entries.map((row) => [row.user.id, row.amountUnits]),
    [
      ['a', '56'],
      ['b', '44'],
    ],
  );
});

it('reserves participant caps for non-void ledger awards and applies pending awards in deterministic order', async () => {
  await person('a');
  await reward('final', 'a', '40');
  await adjustment('decrease', 'final', '-20');
  await reward('held', 'a', '10', { status: 'HELD' });
  await reward('void', 'a', '100', { status: 'VOID' });
  await db.exec(`UPDATE season_policy_versions SET "participantCapUnits" = 100`);
  await reviewedSubmission('first', 'a', { amount: '30' });
  await reviewedSubmission('second', 'a', { amount: '30' });
  const result = await load('a');
  // 40+10 reserves cap, then 30+20 projected; only effective FINALIZED 20 is displayed.
  assert.equal(result.myEntry?.amountUnits, '70');
  assert.equal(result.myEntry?.contributionCount, 3);
  await adjustment('increase', 'held', '20');
  assert.equal((await load('a')).myEntry?.amountUnits, '50');
});

it('never reconstructs pending awards after settlement, zero allocations, or HELD/VOID ledger records', async () => {
  await person('a');
  await reviewedSubmission('approved', 'a');
  await db.exec(
    `INSERT INTO bounty_settlements (id,"bountyId") VALUES ('settled','round-approved')`,
  );
  assert.equal((await load()).totalParticipants, 0);
  await db.exec(`TRUNCATE bounty_settlements;
    INSERT INTO bounty_allocations (id,"bountyId","submissionId") VALUES ('zero','round-approved','approved')`);
  assert.equal((await load()).totalParticipants, 0);
  await db.exec(`TRUNCATE bounty_allocations`);
  await reward('ledger', 'a', '50', { identity: 'identity-approved' });
  assert.equal((await load()).entries[0].amountUnits, '50');
  assert.equal((await load()).entries[0].contributionCount, 1);
  for (const status of ['HELD', 'VOID']) {
    await db.query('UPDATE rewards SET status = $1', [status]);
    assert.equal((await load()).totalParticipants, 0);
  }
});

it('blocks merged identity families already rewarded in another season', async () => {
  await person('a');
  await reviewedSubmission('approved', 'a');
  await db.exec(
    `INSERT INTO contribution_identities (id,"mergedIntoId") VALUES ('merged','identity-approved')`,
  );
  await season('old', -1, 'FINALIZED');
  await reward('old', 'a', '50', { seasonId: 'old', identity: 'merged' });
  assert.equal((await load()).totalParticipants, 0);
});

it('counts the same reviewed contribution once across pending rounds in stable review order', async () => {
  await person('a');
  await reviewedSubmission('first', 'a', { amount: '40' });
  await reviewedSubmission('second', 'a', { amount: '80' });
  await db.exec(`UPDATE bounty_submission_versions SET "signalRevisionId"='revision-first' WHERE id='version-second';
    UPDATE evaluation_decisions SET "evaluatedSignalRevisionId"='revision-first',"contributionIdentityId"='identity-first' WHERE id='decision-second';
    UPDATE bounties SET "reviewsCloseAt"='2026-10-14T01:00Z' WHERE id='round-second'`);
  const result = await load('a');
  assert.equal(result.myEntry?.amountUnits, '40');
  assert.equal(result.myEntry?.contributionCount, 1);
  assert.equal(result.myEntry?.boutCount, 1);
  await db.exec(
    `UPDATE evaluation_decisions SET verdict='REJECTED' WHERE id='decision-first'`,
  );
  assert.equal((await load('a')).myEntry?.amountUnits, '80');
});

it('includes reviewed agent-authored contributions only for their verified human beneficiary', async () => {
  await person('a');
  await person('agent', { actorKind: 'AGENT' });
  await reviewedSubmission('approved', 'a');
  await db.exec(`INSERT INTO bout_actor_ownerships (id,"agentActorId","responsibleActorId") VALUES ('owner','actor-agent','actor-a');
    UPDATE bounty_submission_versions SET "authorActorId"='actor-agent',"ownershipId"='owner'`);
  assert.equal((await load('a')).myEntry?.amountUnits, '80');
  for (const mutate of [
    `UPDATE bout_actor_ownerships SET status='PENDING'`,
    `UPDATE bout_actor_ownerships SET status='ACCEPTED',"acceptedAt"='2026-10-13Z'`,
    `UPDATE bout_actor_ownerships SET "acceptedAt"='2026-10-01Z',"effectiveUntil"='2026-10-12Z'`,
  ]) {
    await db.exec(mutate);
    assert.equal((await load()).totalParticipants, 0, mutate);
  }
  await db.exec(
    `UPDATE bout_actor_ownerships SET status='ENDED',"effectiveUntil"='2026-10-13Z'`,
  );
  assert.equal((await load('a')).myEntry?.amountUnits, '80');
});

it('preserves exact large provisional amounts, ties and self ranks alongside finalized rewards', async () => {
  for (const id of ['a', 'b', 'c']) await person(id);
  const big = '900719925474099312345678901234567890';
  await reviewedSubmission('pending', 'a', { amount: big });
  await db.query(
    'UPDATE bounties SET "budgetUnits"=$1,"authorBudgetUnits"=$1,"maxAwardUnits"=$1',
    [big],
  );
  await db.query(
    'UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=$1,"authorBudgetUnitsSnapshot"=$1,"maxAwardUnitsSnapshot"=$1',
    [big],
  );
  await reward('final', 'b', big);
  await reward('third', 'c', '1');
  const result = await load('a');
  assert.deepEqual(
    result.entries.map((row) => [row.user.id, row.amountUnits, row.rank, row.tied]),
    [
      ['a', big, 1, true],
      ['b', big, 1, true],
      ['c', '1', 3, false],
    ],
  );
  assert.deepEqual(result.myEntry, result.entries[0]);
  assert.equal((await load('b', { view: 'nearby' })).entries.length, 3);
});

it('keeps seasons isolated and rejects unpublished, draft, canceled and absent requested seasons', async () => {
  await season('old', -1, 'FINALIZED');
  await season('unpublished', 1, 'ACTIVE', false);
  await season('draft', 2, 'DRAFT');
  await season('canceled', 3, 'CANCELED');
  await person('a');
  await reward('one', 'a', '10');
  await reward('old', 'a', '900', { seasonId: 'old' });
  const result = await load();
  assert.deepEqual(
    result.seasons.map((row) => row.slug),
    ['s0', 'old'],
  );
  assert.equal(result.entries[0].amountUnits, '10');
  assert.equal((await load(null, { season: 'old' })).entries[0].amountUnits, '900');
  for (const slug of ['unpublished', 'draft', 'canceled', 'missing']) {
    await assert.rejects(load(null, { season: slug }), {
      name: 'LeaderboardSeasonNotFoundError',
    });
  }
});

it('defaults to a current season ahead of later scheduled seasons and handles no public seasons', async () => {
  await season('future', 3, 'SCHEDULED');
  assert.equal((await load()).season?.slug, 's0');
  await db.exec("UPDATE seasons SET status = 'ARCHIVED' WHERE id = 's0'");
  assert.equal((await load()).season?.slug, 'future');
  await db.exec("UPDATE seasons SET status = 'DRAFT'");
  const result = await load();
  assert.equal(result.season, null);
  assert.deepEqual(result.entries, []);
  assert.equal(result.myEntry, null);
});

it('excludes platform, agents, inactive and deleted profiles without rechecking roles or participant eligibility', async () => {
  for (const [id, options] of [
    ['ordinary', {}],
    ['platform', { affiliation: 'PLATFORM' }],
    ['inactive', { active: false }],
    ['agent', { actorKind: 'AGENT' }],
    ['admin', { role: 'ADMIN' }],
    ['deleted', { deleted: true }],
  ] as const) {
    await person(id, options);
    await reward(id, id, '100');
  }
  await db.exec(
    "UPDATE season_participants SET \"eligibilityStatus\" = 'SUSPENDED' WHERE id = 's0-ordinary'",
  );
  assert.deepEqual(
    (await load()).entries.map((row) => row.user.id),
    ['admin', 'ordinary'],
  );
  await db.exec(
    'UPDATE bout_actors SET "deactivatedAt" = now() WHERE id = \'actor-ordinary\'',
  );
  assert.equal((await load()).totalParticipants, 1);
});

it('uses 25-row pages, retrieves my entry beyond the current page, and clamps pages', async () => {
  for (let i = 1; i <= 30; i++) {
    await person(`p${i}`);
    await reward(`r${i}`, `p${i}`, String(1000 - i));
  }
  const result = await load('p30');
  assert.equal(result.entries.length, 25);
  assert.equal(result.myEntry?.position, 30);
  assert.equal(result.hasPreviousPage, false);
  assert.equal(result.hasNextPage, true);
  const last = await load('p1', { page: 999 });
  assert.equal(last.query.page, 2);
  assert.equal(last.entries[0].position, 26);
  assert.equal(last.entries.length, 5);
  assert.equal(last.hasPreviousPage, true);
  assert.equal(last.hasNextPage, false);
  assert.equal(last.myEntry?.rank, 1);
});

it('centers nearby rows and fills both boundaries without personalizing public ranks', async () => {
  for (let i = 1; i <= 8; i++) {
    await person(`p${i}`);
    await reward(`r${i}`, `p${i}`, String(1000 - i));
  }
  for (const [viewer, expected] of [
    ['p1', [1, 2, 3, 4, 5]],
    ['p4', [2, 3, 4, 5, 6]],
    ['p8', [4, 5, 6, 7, 8]],
  ] as const) {
    const result = await load(viewer, { view: 'nearby' });
    assert.deepEqual(
      result.entries.map((row) => row.position),
      expected,
    );
    assert.deepEqual(
      result.entries.map((row) => row.rank),
      expected,
    );
    assert.equal(result.pageSize, 5);
    assert.equal(result.hasNextPage, false);
  }
  assert.deepEqual((await load(null, { view: 'nearby' })).entries, []);
  assert.deepEqual((await load('absent', { view: 'nearby' })).entries, []);
  assert.deepEqual((await load('p1')).entries, (await load('p8')).entries);
});

it('returns all available neighbors when fewer than five participants exist', async () => {
  for (let i = 1; i <= 3; i++) {
    await person(`p${i}`);
    await reward(`r${i}`, `p${i}`, String(i));
  }
  assert.equal((await load('p1', { view: 'nearby' })).entries.length, 3);
});

it('parameterizes requested season and viewer identifiers', async () => {
  const viewer = "x' OR TRUE; --";
  await person('a');
  await reward('r', 'a', '1');
  const result = await load(viewer);
  assert.equal(result.myEntry, null);
  assert.equal(result.totalParticipants, 1);
  assert.equal(lastRankingSql.text.includes(viewer), false);
  assert.ok(lastRankingSql.values.includes(viewer));
  await assert.rejects(load(null, { season: viewer }), {
    name: 'LeaderboardSeasonNotFoundError',
  });
});

function readyAvatar() {
  return {
    status: 'READY',
    isPublic: true,
    deletedAt: null,
    renderCache: {
      original: { blurhash: 'public-hash' },
      derivatives: {
        xs: { key: 'avatars/x.webp', url: 'https://cdn.example.test/avatars/x.webp' },
      },
    },
    file: {
      status: 'READY',
      visibility: 'PUBLIC',
      deletedAt: null,
      nsfwStatus: 'ALLOWED',
      key: 'avatars/x.webp',
      renderCache: {},
      blurhash: 'file-hash',
    },
  };
}

it('projects public avatars but hides authoritative blocked/private/deleted and signed media', async () => {
  await person('a');
  await reward('a', 'a', '1');
  profiles.get('a').currentAvatar = readyAvatar();
  assert.equal(
    (await load()).entries[0].user.avatarUrl,
    'https://cdn.example.test/avatars/x.webp',
  );
  for (const mutate of [
    (a: any) => {
      a.file.nsfwStatus = 'BLOCKED';
    },
    (a: any) => {
      a.file.visibility = 'PRIVATE';
    },
    (a: any) => {
      a.deletedAt = now;
    },
    (a: any) => {
      a.file.deletedAt = now;
    },
    (a: any) => {
      a.isPublic = false;
    },
    (a: any) => {
      a.file.key = 'private/x.webp';
    },
    (a: any) => {
      a.file.renderCache = { blockedReason: 'NSFW' };
    },
    (a: any) => {
      a.renderCache.derivatives.xs.url =
        'https://cdn.example.test/x?X-Amz-Signature=secret';
    },
    (a: any) => {
      a.renderCache.derivatives.xs.url = 'https://cdn.example.test/%2570rivate/x.webp';
    },
    (a: any) => {
      a.renderCache.derivatives.xs.key = 'protected/x.webp';
    },
  ]) {
    const image = readyAvatar();
    mutate(image);
    profiles.get('a').currentAvatar = image;
    const user = (await load()).entries[0].user;
    assert.equal(user.avatarUrl, null);
    assert.equal(user.avatarBlurhash, null);
  }
});

it('allows aggregate totals larger than an individual uint256 reward without Number rounding', async () => {
  const max = (2n ** 256n - 1n).toString();
  await person('a');
  await reward('a1', 'a', max);
  await reward('a2', 'a', max);
  assert.equal((await load()).entries[0].amountUnits, (BigInt(max) * 2n).toString());
});

it('aborts before reading any database state', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    fixture().loadLeaderboardData({
      scope: { viewerId: null, language: 'ko' },
      query: { season: null, page: 1, view: 'all' },
      signal: controller.signal,
      now,
    }),
    { name: 'AbortError' },
  );
  assert.deepEqual(calls, []);
});

it('preserves ties across a page boundary and counts one identity once', async () => {
  for (let i = 1; i <= 26; i++) {
    const id = `p${String(i).padStart(2, '0')}`;
    await person(id);
    await reward(id, id, i >= 25 ? '1' : String(1000 - i));
  }
  const first = await load(),
    second = await load(null, { page: 2 });
  assert.equal(first.entries.at(-1)?.rank, 25);
  assert.equal(first.entries.at(-1)?.tied, true);
  assert.equal(second.entries[0].rank, 25);
  assert.equal(second.entries[0].position, 26);
  assert.equal(second.entries[0].tied, true);
  // Distinct counts remain robust even if duplicate historical input is encountered.
  await reward('duplicate', 'p01', '1', { identity: 'identity-p01' });
  assert.equal((await load()).entries[0].contributionCount, 1);
});

it('uses a fresh field-first season title and falls back without exposing translation metadata', async () => {
  await db.query(
    'UPDATE seasons SET i18n = $1, "lastEditedAt" = $2, "lastLocalizedAt" = $3',
    [
      { title: { ko: '시즌 제로' }, privateMetadata: 'never-public' },
      new Date('2026-10-01Z'),
      now,
    ],
  );
  const fresh = await load();
  assert.equal(fresh.season?.title, '시즌 제로');
  assert.equal(JSON.stringify(fresh).includes('never-public'), false);
  await db.query('UPDATE seasons SET "lastEditedAt" = $1', [new Date('2026-10-16Z')]);
  assert.equal((await load()).season?.title, 's0');
});

it('private activity projections preserve shared-budget competition before narrowing to one viewer', async () => {
  await person('a');
  await person('b');
  await reviewedSubmission('mine', 'a', { bountyId: 'shared', amount: '80' });
  await reviewedSubmission('theirs', 'b', { bountyId: 'shared', amount: '80' });
  await db.exec(`UPDATE bounties SET "budgetUnits"=100,"authorBudgetUnits"=100 WHERE id='shared';
    UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=100,"authorBudgetUnitsSnapshot"=100 WHERE "bountyId"='shared';`);
  const sql = Prisma.sql`${reviewedRewardProjectionSql(['s0'], now)}
    SELECT "submissionId", "submissionVersionId", "decisionId", "seasonId", amount::text AS "amountUnits"
    FROM reviewed_capped WHERE "beneficiaryActorId"='actor-a'`;
  const projection = (await db.query(sql.text, sql.values)).rows;
  assert.deepEqual(projection, [
    {
      submissionId: 'mine',
      submissionVersionId: 'version-mine',
      decisionId: 'decision-mine',
      seasonId: 's0',
      amountUnits: '50',
    },
  ]);
  assert.equal((await load('a')).myEntry?.amountUnits, '50');
  const activitySql = activityReviewedRewardsSql(
    'a',
    ['s0'],
    ['decision-mine', 'decision-theirs'],
    now,
  );
  assert.deepEqual((await db.query(activitySql.text, activitySql.values)).rows, [
    { kind: 'total', seasonId: 's0', decisionId: null, amountUnits: '50' },
    { kind: 'entry', seasonId: 's0', decisionId: 'decision-mine', amountUnits: '50' },
  ]);
  const totalsOnly = activityReviewedRewardsSql('a', ['s0'], [], now);
  assert.deepEqual((await db.query(totalsOnly.text, totalsOnly.values)).rows, [
    { kind: 'total', seasonId: 's0', decisionId: null, amountUnits: '50' },
  ]);
  for (const sql of [
    activityReviewedRewardsSql('absent', ['s0'], ['decision-mine'], now),
    activityReviewedRewardsSql('a', [], ['decision-mine'], now),
  ])
    assert.deepEqual((await db.query(sql.text, sql.values)).rows, []);
  assert.equal((await db.query('SELECT * FROM rewards')).rows.length, 0);
});

it('activity pending summary groups full seasons with caps, preserves zero inline awards and FINAL-unsettled precision', async () => {
  await person('a');
  await season('s1', 1, 'REVIEWING');
  await db.exec(`INSERT INTO season_policy_versions (id,"seasonId") VALUES ('policy-s1','s1');
    UPDATE season_policy_versions SET "participantCapUnits"=70 WHERE "seasonId"='s0';`);
  await reviewedSubmission('s0-first', 'a', { amount: '70' });
  await reviewedSubmission('s0-second', 'a', { amount: '30' });
  const big = '900719925474099312345678901234567890';
  await reviewedSubmission('old-final', 'a', {
    seasonId: 's1',
    stage: 'FINAL',
    amount: big,
  });
  await db.query(
    `UPDATE bounties SET "budgetUnits"=$1,"authorBudgetUnits"=$1,"maxAwardUnits"=$1 WHERE id='round-old-final'`,
    [big],
  );
  await db.query(
    `UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=$1,"authorBudgetUnitsSnapshot"=$1,"maxAwardUnitsSnapshot"=$1 WHERE "bountyId"='round-old-final'`,
    [big],
  );
  await db.exec(
    `UPDATE evaluation_decisions SET "appealDeadlineAt"='2026-10-14Z' WHERE id='decision-old-final'`,
  );
  const sql = activityReviewedRewardsSql('a', ['s0', 's1'], ['decision-s0-second'], now);
  const rows = (
    await db.query<{
      kind: 'total' | 'entry';
      seasonId: string;
      decisionId: string | null;
      amountUnits: string;
    }>(sql.text, sql.values)
  ).rows;
  assert.deepEqual(
    rows
      .filter((row) => row.kind === 'total')
      .sort((a, b) => String(a.seasonId).localeCompare(String(b.seasonId))),
    [
      { kind: 'total', seasonId: 's0', decisionId: null, amountUnits: '70' },
      { kind: 'total', seasonId: 's1', decisionId: null, amountUnits: big },
    ],
  );
  assert.deepEqual(
    rows.filter((row) => row.kind === 'entry'),
    [
      {
        kind: 'entry',
        seasonId: 's0',
        decisionId: 'decision-s0-second',
        amountUnits: '0',
      },
    ],
  );
  const otherSeason = activityReviewedRewardsSql('a', ['s1'], [], now);
  assert.deepEqual((await db.query(otherSeason.text, otherSeason.values)).rows, [
    { kind: 'total', seasonId: 's1', decisionId: null, amountUnits: big },
  ]);
  assert.equal((await load('a', { season: 's0' })).myEntry?.amountUnits, '70');
  assert.equal((await load('a', { season: 's1' })).myEntry?.amountUnits, big);
  assert.equal((await db.query('SELECT * FROM rewards')).rows.length, 0);
});

it('activity pending summary never reconstructs a finalized, HELD or VOID identity', async () => {
  await person('a');
  await reviewedSubmission('pending', 'a', { amount: '80' });
  const sql = activityReviewedRewardsSql('a', ['s0'], [], now);
  assert.deepEqual((await db.query(sql.text, sql.values)).rows, [
    { kind: 'total', seasonId: 's0', decisionId: null, amountUnits: '80' },
  ]);
  await reward('settled', 'a', '80', { identity: 'identity-pending' });
  for (const status of ['FINALIZED', 'HELD', 'VOID']) {
    await db.query("UPDATE rewards SET status=$1 WHERE id='settled'", [status]);
    assert.deepEqual((await db.query(sql.text, sql.values)).rows, []);
    assert.equal((await load('a')).totalParticipants, status === 'FINALIZED' ? 1 : 0);
  }
});

async function choiceRound(mode: string, unresolved = 'QUALITY') {
  await person('choice-a');
  await person('choice-b');
  await reviewedSubmission('choice-a', 'choice-a', {
    bountyId: 'choice-round',
    score: 9000,
    amount: null,
  });
  await reviewedSubmission('choice-b', 'choice-b', {
    bountyId: 'choice-round',
    score: 8000,
    amount: null,
  });
  await db.exec(`INSERT INTO mission_choice_versions VALUES ('choice-version','BOUT:choice-round','choice-hash','2026-10-01Z');
    INSERT INTO mission_choice_options VALUES ('option-a','choice-version','A'),('option-b','choice-version','B');
    UPDATE bounty_policy_versions SET "choiceVersionId"='choice-version',"choiceOwnerKeySnapshot"='BOUT:choice-round',"choiceSpecHashSnapshot"='choice-hash',"formulaVersion"='choice-pro-rata-v1' WHERE "bountyId"='choice-round';
    UPDATE signal_revisions SET "choiceVersionId"='choice-version',"choiceOwnerKeySnapshot"='BOUT:choice-round',"choiceSpecHashSnapshot"='choice-hash',"selectedChoiceOptionId"='option-a',"selectedChoiceKeySnapshot"='A' WHERE id='revision-choice-a';
    UPDATE signal_revisions SET "choiceVersionId"='choice-version',"choiceOwnerKeySnapshot"='BOUT:choice-round',"choiceSpecHashSnapshot"='choice-hash',"selectedChoiceOptionId"='option-b',"selectedChoiceKeySnapshot"='B' WHERE id='revision-choice-b';`);
  await db.query(
    'UPDATE bounty_policy_versions SET "choiceRewardPolicy"=$1 WHERE "bountyId"=$2',
    [
      {
        version: 1,
        mode,
        unresolved,
        ...(mode === 'WEIGHTED' ? { weightsBps: { A: 10000, B: 5000 } } : {}),
      },
      'choice-round',
    ],
  );
}
async function projectedChoiceAmounts() {
  const sql = Prisma.sql`${reviewedRewardProjectionSql(['s0'], now)} SELECT "submissionId",amount::text FROM reviewed_capped ORDER BY "submissionId"`;
  return (await db.query(sql.text, sql.values)).rows;
}
it('choice winner projection waits for an outcome, supports provisional results, and does not revive an invalidated outcome', async () => {
  await choiceRound('WINNER_ONLY');
  assert.deepEqual(await projectedChoiceAmounts(), []);
  await db.exec(
    `INSERT INTO mission_choice_resolutions VALUES ('res1','choice-version',1,'PROVISIONAL','RESOLVED','2026-10-14Z',NULL,'A')`,
  );
  assert.deepEqual(await projectedChoiceAmounts(), [
    { submissionId: 'choice-a', amount: '90' },
    { submissionId: 'choice-b', amount: '0' },
  ]);
  await db.exec(
    `INSERT INTO mission_choice_resolutions VALUES ('res2','choice-version',2,'INVALIDATED','RESOLVED','2026-10-14Z','2026-10-14Z','B')`,
  );
  assert.deepEqual(await projectedChoiceAmounts(), []);
});
it('choice weighted SQL projection matches exact settlement pro-rata and cap arithmetic', async () => {
  await choiceRound('WEIGHTED');
  await db.exec(
    `UPDATE bounties SET "budgetUnits"=100,"authorBudgetUnits"=100 WHERE id='choice-round'; UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=100,"authorBudgetUnitsSnapshot"=100 WHERE "bountyId"='choice-round';UPDATE season_policy_versions SET "participantCapUnits"=20 WHERE id='policy-s0';`,
  );
  assert.deepEqual(await projectedChoiceAmounts(), [
    { submissionId: 'choice-a', amount: '20' },
    { submissionId: 'choice-b', amount: '20' },
  ]);
});
it('choice equal and terminal no-conclusion fallback use the same eligible group before viewer filtering', async () => {
  await choiceRound('WINNER_ONLY', 'EQUAL');
  await db.exec(
    `INSERT INTO mission_choice_resolutions VALUES ('res1','choice-version',1,'FINAL','NO_CONCLUSION','2026-10-14Z',NULL,NULL); UPDATE bounties SET "budgetUnits"=101,"authorBudgetUnits"=101 WHERE id='choice-round'; UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=101,"authorBudgetUnitsSnapshot"=101 WHERE "bountyId"='choice-round';`,
  );
  assert.deepEqual(await projectedChoiceAmounts(), [
    { submissionId: 'choice-a', amount: '50' },
    { submissionId: 'choice-b', amount: '50' },
  ]);
});

it('effective zero weighted rounding and zero proposals never consume a later payable contribution identity', async () => {
  await person('a');
  await reviewedSubmission('zero', 'a', { amount: '1' });
  await reviewedSubmission('later', 'a', { amount: '80' });
  await db.exec(`UPDATE bounty_submission_versions SET "signalRevisionId"='revision-zero' WHERE id='version-later';
 UPDATE evaluation_decisions SET "evaluatedSignalRevisionId"='revision-zero',"contributionIdentityId"='identity-zero' WHERE id='decision-later';
 UPDATE bounties SET "reviewsCloseAt"='2026-10-14T01:00Z' WHERE id='round-later';
 INSERT INTO mission_choice_versions VALUES ('choice-zero','BOUT:round-zero','hash','2026-10-01Z');
 INSERT INTO mission_choice_options VALUES ('option-zero','choice-zero','A');
 UPDATE signal_revisions SET "choiceVersionId"='choice-zero',"choiceOwnerKeySnapshot"='BOUT:round-zero',"choiceSpecHashSnapshot"='hash',"selectedChoiceOptionId"='option-zero',"selectedChoiceKeySnapshot"='A' WHERE id='revision-zero';
 UPDATE bounty_policy_versions SET "choiceVersionId"='choice-zero',"choiceOwnerKeySnapshot"='BOUT:round-zero',"choiceSpecHashSnapshot"='hash',"choiceRewardPolicy"='{"version":1,"mode":"WEIGHTED","weightsBps":{"A":1,"B":10000},"unresolved":"QUALITY"}'::jsonb WHERE "bountyId"='round-zero';`);
  assert.equal((await load('a')).myEntry?.amountUnits, '80');
  await db.exec(
    `UPDATE evaluation_decisions SET "proposedAwardUnits"=0 WHERE id='decision-zero'`,
  );
  assert.equal((await load('a')).myEntry?.amountUnits, '80');
});

it('EQUAL recomputes its denominator after another round owns a duplicate identity', async () => {
  await person('a');
  await person('b');
  await reviewedSubmission('first', 'a', { amount: '40' });
  await reviewedSubmission('shared', 'a', { bountyId: 'equal-round', amount: '80' });
  await reviewedSubmission('remaining', 'b', { bountyId: 'equal-round', amount: '80' });
  await db.exec(`UPDATE bounty_submission_versions SET "signalRevisionId"='revision-first' WHERE id='version-shared';UPDATE evaluation_decisions SET "evaluatedSignalRevisionId"='revision-first',"contributionIdentityId"='identity-first' WHERE id='decision-shared';UPDATE bounties SET "budgetUnits"=100,"authorBudgetUnits"=100,"reviewsCloseAt"='2026-10-14T01:00Z' WHERE id='equal-round';UPDATE bounty_policy_versions SET "budgetUnitsSnapshot"=100,"authorBudgetUnitsSnapshot"=100 WHERE "bountyId"='equal-round';
 INSERT INTO mission_choice_versions VALUES ('equal-choice','BOUT:equal-round','hash','2026-10-01Z');INSERT INTO mission_choice_options VALUES ('equal-option','equal-choice','A');
 UPDATE signal_revisions SET "choiceVersionId"='equal-choice',"choiceOwnerKeySnapshot"='BOUT:equal-round',"choiceSpecHashSnapshot"='hash',"selectedChoiceOptionId"='equal-option',"selectedChoiceKeySnapshot"='A' WHERE id IN ('revision-first','revision-remaining');
 UPDATE bounty_policy_versions SET "choiceVersionId"='equal-choice',"choiceOwnerKeySnapshot"='BOUT:equal-round',"choiceSpecHashSnapshot"='hash',"choiceRewardPolicy"='{"version":1,"mode":"EQUAL","unresolved":"QUALITY"}'::jsonb WHERE "bountyId"='equal-round';`);
  assert.equal((await load('a')).myEntry?.amountUnits, '40');
  assert.equal((await load('b')).myEntry?.amountUnits, '100');
});
