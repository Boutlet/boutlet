import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Prisma } from '@prisma/client';
import ts from 'typescript';

import type { ChoiceContext } from '~/common/choices/participation-choice';
import {
  parseChoiceRewardPolicy,
  publicChoiceContext,
} from '~/common/choices/participation-choice';
import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';
import { ACTIVITY_PAGE_SIZE } from '~/lib/activity/queries';
import type { ActivityQuery } from '~/lib/activity/types';
import { signalComposePath } from '~/lib/posts/compose/signal-compose';

import { participationChoice } from '../../../../tests/fixtures/participation-choice';
import { reviewedRewardProjectionSql } from '../rewards/reviewed-reward-projection';
import {
  ActivityTargetNotFoundError,
  findActivityFocus,
  locateActivityFocus,
} from './activity-focus';
import {
  activityReviewedRewardsSql,
  activityRowsSql,
  effectiveActivityRewardsSql,
} from './activity-policy';

const now = new Date('2026-10-15T00:00:00Z');
const season = {
  id: 's0',
  slug: 'season-0',
  title: 'Season 0',
  status: 'ACTIVE',
  unitSymbol: 'BOUT',
  unitDecimals: 6,
  startsAt: now,
  submissionsEndAt: now,
  i18n: { title: { ko: '시즌 0' } },
  lastEditedAt: null,
  lastLocalizedAt: null,
};
const sourcePost = {
  id: 'post',
  authorId: 'alice',
  title: 'current title',
  previewText: 'private own preview',
  status: 'PUBLISHED',
  deletedAt: null,
  i18n: null,
  lastEditedAt: null,
  lastLocalizedAt: null,
};
const published = {
  id: 'decision',
  submissionVersionId: 'v2',
  evaluatedSignalRevisionId: 'revision2',
  appealDeadlineAt: new Date('2026-10-18Z'),
  stage: 'FINAL',
  verdict: 'ACCEPTED',
  scoreBps: 8000,
  rationale: 'Published review',
  publishedAt: now,
  redactedAt: null,
  i18n: null,
};
const ownSignal = {
  id: 'signal',
  boutId: 'bout',
  missionId: null,
  status: 'ACTIVE',
  post: sourcePost,
};
function fixture({
  hidden = false,
  privateDecision = false,
  noReward = false,
  zeroAllocation = false,
  empty = false,
  translated = false,
  provisional = false,
  rejected = false,
  expired = false,
  beforeReview = false,
  appealed = false,
  statusRows,
  projectionRows,
  noActivityRows = false,
  seasons = [season],
  focusedHistoryOutsideLimit = false,
  delegated = false,
  choice,
}: {
  hidden?: boolean;
  privateDecision?: boolean;
  noReward?: boolean;
  zeroAllocation?: boolean;
  empty?: boolean;
  translated?: boolean;
  provisional?: boolean;
  rejected?: boolean;
  expired?: boolean;
  beforeReview?: boolean;
  appealed?: boolean;
  statusRows?: Array<{ status: string; count: bigint }>;
  projectionRows?: Array<{
    kind: 'total' | 'entry';
    seasonId: string;
    decisionId: string | null;
    amountUnits: string;
  }>;
  noActivityRows?: boolean;
  seasons?: Array<typeof season>;
  focusedHistoryOutsideLimit?: boolean;
  delegated?: boolean;
  choice?: ChoiceContext;
} = {}) {
  const calls: Array<{ model: string; args: any }> = [];
  const latestDecision = {
    ...published,
    stage: provisional ? 'PROVISIONAL' : 'FINAL',
    verdict: rejected ? 'REJECTED' : 'ACCEPTED',
    appealDeadlineAt: new Date(expired ? '2026-10-14Z' : '2026-10-18Z'),
    ...(privateDecision ? { publishedAt: null } : {}),
  };
  const frozenChoice = choice
    ? {
        id: choice.versionId,
        configHash: choice.configHash,
        ownerKey: choice.ownerKey,
        scope: choice.scope,
        targetId: choice.targetId,
        prompt: choice.prompt,
        selectionRequired: choice.selectionRequired,
        resolutionMode: choice.resolutionMode,
        resolutionDeadlineAt: choice.resolutionDeadlineAt,
        resolutionCriteria: choice.resolutionCriteria,
        options: choice.options,
        i18n: choice.i18n,
        publishedAt: now,
        resolutions: choice.resolution
          ? [
              {
                ...choice.resolution,
                version: 1,
                resolvedChoiceOptionId: choice.resolution.optionId,
                resolvedChoiceKeySnapshot: choice.resolution.optionKey,
              },
            ]
          : [],
      }
    : undefined;
  const choiceFields = choice
    ? { choiceVersion: frozenChoice, selectedChoiceOptionId: choice.selectedOptionId }
    : {};
  const signal = {
    ...ownSignal,
    revisions: [{ version: 2, ...choiceFields }],
    _count: { submissions: 51 },
    submissions: [
      {
        id: 'v2',
        version: 2,
        submittedAt: now,
        signalRevisionId: 'revision2',
        policyVersion: { choiceRewardPolicy: choice?.rewardPolicy },
        signalRevision: {
          ...choiceFields,
          version: 2,
          redactedAt: null,
          title: 'Historical delegated title',
          contentText: 'Historical delegated content',
          i18n: null,
        },
        submission: {
          id: 'submission',
          status: provisional ? 'PROVISIONAL' : 'ACCEPTED',
          withdrawnAt: null,
          _count: { appeals: appealed ? 1 : 0 },
          participant: {
            responsibleActor: {
              kind: 'HUMAN',
              isActive: true,
              deactivatedAt: null,
              userId: 'alice',
              user: { kind: 'HUMAN', isActive: true, deletedAt: null },
            },
          },
          decisions: [latestDecision],
          appeals: appealed
            ? [
                {
                  id: 'appeal',
                  originalDecisionId: 'decision',
                  reason: 'Please review',
                  status: 'OPEN',
                  createdAt: now,
                  resolvedAt: null,
                  resolutionReason: null,
                  redactedAt: null,
                  i18n: null,
                },
              ]
            : [],
          latestVersion: 2,
          seasonId: 's0',
          bounty: {
            title: 'round',
            status: 'REVIEWING',
            finalizedAt: null,
            settlement: null,
            submissionsCloseAt: new Date('2026-10-13Z'),
            reviewsCloseAt: new Date(beforeReview ? '2026-10-16Z' : '2026-10-14Z'),
            i18n: null,
            lastEditedAt: null,
            lastLocalizedAt: null,
          },
          allocation: zeroAllocation
            ? { awardUnits: new Prisma.Decimal(0), settlement: { status: 'FINALIZED' } }
            : null,
        },
        decisions: privateDecision ? [{ ...published, publishedAt: null }] : [published],
      },
    ],
  };
  const reward = {
    id: 'reward',
    seasonId: 's0',
    amountUnits: new Prisma.Decimal('900719925474099312345'),
    finalizedAt: now,
    adjustments: [
      { id: 'adjustment', deltaUnits: new Prisma.Decimal(-345), appliedAt: now },
    ],
    allocation: {
      scoreBps: 8000,
      reason: 'internal allocation reason',
      i18n: null,
      decision: {
        ...published,
        ...(privateDecision ? { publishedAt: null } : {}),
        submissionVersion: {
          version: 1,
          signalRevision: {
            title: 'rewarded revision title',
            redactedAt: null,
            i18n: null,
          },
          signal: ownSignal,
        },
      },
    },
  };
  if (delegated) {
    signal.post = {
      ...signal.post,
      authorId: 'other-current-agent-account',
      title: 'FUTURE PRIVATE TITLE',
      previewText: 'FUTURE PRIVATE BODY',
    };
    signal.revisions = [{ version: 999, ...choiceFields, choiceVersion: undefined }];
  }
  const focusedSubmission = signal.submissions[0];
  if (focusedHistoryOutsideLimit) {
    signal.submissions = Array.from({ length: 50 }, (_, index) => ({
      ...focusedSubmission,
      id: `other-${index}`,
      version: 1,
      submission: { ...focusedSubmission.submission, id: `other-submission-${index}` },
    }));
    signal._count.submissions = 75;
  }
  const record = (model: string, result: any) => (args: any) => {
    calls.push({ model, args });
    return Promise.resolve(result);
  };
  const tx = {
    season: { findMany: record('season', empty ? [] : seasons) },
    signal: { findMany: record('signal', [signal]) },
    bountySubmissionVersion: {
      findFirst: record('focusedSubmission', focusedSubmission),
    },
    composeDraftSlot: { findMany: record('draft', []) },
    reward: { findMany: record('reward', [reward]) },
    bout: {
      findMany: record(
        'bout',
        hidden
          ? []
          : [
              {
                id: 'bout',
                title: 'Parent',
                rootPostId: 'parent',
                rootPost: translated
                  ? {
                      ...sourcePost,
                      lang: 'EN',
                      title: 'Parent source',
                      i18n: {
                        localizationVersion: 2,
                        title: { en: 'Parent source', ko: '번역된 주제' },
                      },
                    }
                  : null,
                status: 'OPEN',
                i18n: null,
                lastEditedAt: null,
                lastLocalizedAt: null,
              },
            ],
      ),
    },
    mission: { findMany: record('mission', []) },
    $queryRaw: async (sql: Prisma.Sql) => {
      calls.push({ model: 'sql', args: sql });
      if (sql.text.includes('SELECT s."seasonId", sv."signalId" AS "entryId"'))
        return [{ seasonId: 's0', entryId: 'signal' }];
      if (sql.text.includes('ranked_targets'))
        return [{ status: provisional ? 'results' : 'completed', position: 1n }];
      if (sql.text.includes('GROUP BY status'))
        return empty
          ? []
          : (statusRows ?? [
              { status: provisional ? 'results' : 'completed', count: 1n },
              { status: 'draft', count: 2n },
            ]);
      if (sql.text.includes('SELECT MIN(moment)'))
        return [{ nextTransitionAt: new Date('2026-10-18Z') }];
      if (sql.text.includes('viewer_reviewed AS')) {
        const rows =
          projectionRows ??
          (noReward && !rejected && !privateDecision && !beforeReview
            ? [
                {
                  kind: 'total',
                  seasonId: 's0',
                  decisionId: null,
                  amountUnits: '900719925474099312345',
                },
                {
                  kind: 'entry',
                  seasonId: 's0',
                  decisionId: 'decision',
                  amountUnits: '900719925474099312345',
                },
              ]
            : []);
        return rows.filter(
          (row) => row.kind !== 'entry' || sql.values.includes(row.decisionId),
        );
      }
      if (sql.text.includes('SUM(amount)'))
        return empty || noReward
          ? []
          : [{ seasonId: 's0', amountUnits: '900719925474099312000', count: 1n }];
      if (sql.text.includes('SELECT * FROM activity_rows'))
        return empty || noActivityRows
          ? []
          : [
              {
                id: 'signal',
                kind: 'signal',
                status: provisional ? 'results' : 'completed',
                updatedAt: now,
              },
            ];
      return empty || noReward ? [] : [{ id: 'reward' }];
    },
  };
  const mocks: Record<string, unknown> = {
    '@prisma/client': { Prisma },
    './activity-focus': {
      ActivityTargetNotFoundError,
      findActivityFocus,
      locateActivityFocus,
    },
    '~/.server/db/prisma/prisma': {
      prisma: {
        $transaction: async (fn: (client: typeof tx) => unknown, options: unknown) => {
          calls.push({ model: 'transaction', args: options });
          return fn(tx);
        },
      },
    },
    '~/.server/services/posts/utils/build-connected-post-where': {
      buildConnectedPostPolicy: () => ({
        visibleBoutWhere: { redactedAt: null },
        visibleMissionWhere: { redactedAt: null },
      }),
    },
    '~/common/choices/participation-choice': {
      parseChoiceRewardPolicy,
      publicChoiceContext,
    },
    '~/common/utils/post-preview-i18n': { projectPostPreviewI18n },
    '~/lib/activity/queries': { ACTIVITY_PAGE_SIZE },
    '~/lib/posts/compose/signal-compose': { signalComposePath },
    './activity-policy': {
      activityReviewedRewardsSql,
      activityRowsSql,
      effectiveActivityRewardsSql,
    },
  };
  const module = { exports: {} as Record<string, any> };
  const js = ts.transpileModule(
    readFileSync(new URL('./activity.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  new Function('require', 'module', 'exports', js)(
    (name: string) => {
      assert(Object.hasOwn(mocks, name), name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    calls,
    load: (query: Partial<ActivityQuery> = {}, viewerId: string | null = 'alice') =>
      module.exports.loadActivityData({
        scope: { viewerId, language: 'ko' },
        query: {
          season: 'season-0',
          tab: 'participation',
          status: 'all',
          page: 1,
          ...query,
        },
        signal: new AbortController().signal,
        now,
      }),
  };
}
test('DTO contains published final decision and rewarded revision, lossless adjusted ledger; summary independent of page/filter', async () => {
  const f = fixture();
  const result = await f.load();
  assert.equal(result.summary.draftCount, 2);
  assert.equal(result.totalCount, 1);
  assert.equal(result.summary.rewardTotals[0].amountUnits, '900719925474099312000');
  assert.equal(result.entries[0].submissions[0].version, 2);
  assert.equal(result.entries[0].hasMoreSubmissions, true);
  const reward = result.entries[0].rewards[0];
  assert.equal(reward.submissionVersion, 1);
  assert.equal(reward.postTitle, 'rewarded revision title');
  assert.equal(reward.adjustmentUnits, '-345');
  assert.equal(reward.reason, 'Published review');
  assert.equal(result.entries[0].rewardState, 'confirmed');
  assert(!JSON.stringify(result).includes('internal allocation reason'));
  const selection = f.calls.find((c) => c.model === 'signal')!;
  assert.deepEqual(selection.args.where.OR[0], { authorActor: { userId: 'alice' } });
  assert.deepEqual(selection.args.where.OR[1].submissions.some.beneficiaryActor, {
    userId: 'alice',
  });
  assert.equal(selection.args.select.submissions.take, 50);
  assert.equal(
    selection.args.select.submissions.select.submission.select.decisions.where,
    undefined,
  );
  assert.deepEqual(
    selection.args.select.submissions.select.submission.select.decisions.orderBy,
    { version: 'desc' },
  );
  assert.equal(selection.args.select.submissions.select.evaluations, undefined);
});
test('unavailable parent preserves history and ledger but removes source text and links', async () => {
  const result = await fixture({ hidden: true }).load();
  const entry = result.entries[0];
  assert.equal(entry.title, null);
  assert.equal(entry.excerpt, null);
  assert.equal(entry.href, null);
  assert.equal(entry.target.title, null);
  assert.equal(entry.rewards[0].postTitle, null);
  assert.equal(entry.rewards[0].postHref, null);
  assert.equal(entry.rewards[0].amountUnits, '900719925474099312000');
});
test('unpublished decisions never expose scores/rationale; settled no-reward differs from pending', async () => {
  const hidden = await fixture({ privateDecision: true }).load();
  assert.equal(hidden.entries[0].submissions[0].decision, null);
  assert.equal(hidden.entries[0].rewards[0].scoreBps, null);
  assert.equal(hidden.entries[0].rewards[0].reason, null);
  assert.equal(
    (await fixture({ noReward: true }).load()).entries[0].rewardState,
    'pending',
  );
  assert.equal(
    (await fixture({ noReward: true, zeroAllocation: true }).load()).entries[0]
      .rewardState,
    'none',
  );
});
test('unreleased season not substituted, anonymous service rejected, no seasons allow free All', async () => {
  const f = fixture();
  await assert.rejects(f.load({}, null), /authentication/);
  assert.equal(f.calls.length, 0);
  await assert.rejects(f.load({ season: 'unknown' }), { name: 'Error' });
  const result = await fixture({ empty: true }).load({ season: null });
  assert.equal(result.query.season, 'all');
  assert.equal(result.season, null);
  assert.deepEqual(result.entries, []);
});

test('target labels prefer current root Post localization from the worker', async () => {
  const result = await fixture({ translated: true }).load();
  assert.equal(result.entries[0].target.title, '번역된 주제');
});

test('public provisional result exposes exact projected reward and stored appeal deadline without changing finalized summary', async () => {
  const f = fixture({ provisional: true, noReward: true });
  const result = await f.load({ status: 'results' });
  const submission = result.entries[0].submissions[0];
  assert.equal(submission.submissionId, 'submission');
  assert.equal(submission.decision.stage, 'PROVISIONAL');
  assert.equal(submission.projectedReward.amountUnits, '900719925474099312345');
  assert.equal(submission.projectedReward.unitDecimals, 6);
  assert.equal(submission.decision.appealDeadlineAt, '2026-10-18T00:00:00.000Z');
  assert.equal(submission.canAppeal, true);
  assert.deepEqual(result.summary.rewardTotals, []);
  assert.deepEqual(result.summary.provisionalRewardTotals, [
    {
      seasonId: 's0',
      seasonTitle: '시즌 0',
      unitSymbol: 'BOUT',
      unitDecimals: 6,
      amountUnits: submission.projectedReward.amountUnits,
    },
  ]);
  assert.deepEqual(result.summary.statusCounts, {
    all: 1,
    submitted: 0,
    reviewing: 0,
    results: 1,
    completed: 0,
    draft: 2,
    withdrawn: 0,
  });
  assert.equal(result.summary.inProgressCount, 1);
  assert.equal(result.nextTransitionAt, '2026-10-18T00:00:00.000Z');
});
test('negative provisional result projects zero and still allows appeal; ended window and duplicate appeals do not', async () => {
  const rejected = (
    await fixture({ provisional: true, rejected: true, noReward: true }).load()
  ).entries[0].submissions[0];
  assert.equal(rejected.projectedReward.amountUnits, '0');
  assert.equal(rejected.canAppeal, true);
  const ended = (await fixture({ provisional: true, expired: true }).load()).entries[0]
    .submissions[0];
  assert.equal(ended.decision.stage, 'PROVISIONAL');
  assert.equal(ended.appealUnavailableReason, 'deadlinePassed');
  const appealed = (
    await fixture({ provisional: true, appealed: true, expired: true }).load()
  ).entries[0].submissions[0];
  assert.equal(appealed.canAppeal, false);
  assert.equal(appealed.appeal.status, 'OPEN');
  assert.equal(appealed.appealUnavailableReason, 'alreadyAppealed');
});
test('provisional result stays private before review close and hidden targets cannot launch appeal', async () => {
  const early = (await fixture({ provisional: true, beforeReview: true }).load())
    .entries[0].submissions[0];
  assert.equal(early.decision, null);
  assert.equal(early.canAppeal, false);
  assert.equal(early.projectedReward, null);
  const hidden = (await fixture({ provisional: true, hidden: true }).load()).entries[0]
    .submissions[0];
  assert.equal(hidden.canAppeal, false);
  assert.equal(hidden.appealUnavailableReason, 'withdrawn');
});

test('registered final rejection completes with zero even without a reward row while accepted final awaits settlement', async () => {
  const rejected = (await fixture({ rejected: true, noReward: true }).load()).entries[0];
  assert.equal(rejected.status, 'completed');
  assert.equal(rejected.rewardState, 'none');
  assert.equal(rejected.submissions[0].decision.stage, 'FINAL');
  const accepted = (await fixture({ noReward: true }).load()).entries[0];
  assert.equal(accepted.status, 'completed');
  assert.equal(accepted.rewardState, 'pending');
  assert.equal(accepted.submissions[0].canAppeal, false);
});

test('all status counts and pending totals stay season-wide on rewards, later pages and empty filters', async () => {
  const options = {
    statusRows: [
      { status: 'submitted', count: 4n },
      { status: 'reviewing', count: 26n },
      { status: 'results', count: 3n },
      { status: 'completed', count: 2n },
      { status: 'draft', count: 7n },
      { status: 'withdrawn', count: 1n },
    ],
    projectionRows: [
      {
        kind: 'total' as const,
        seasonId: 's0',
        decisionId: null,
        amountUnits: '123456789012345678901234567890',
      },
    ],
  };
  const rewards = await fixture(options).load({ tab: 'rewards' });
  const secondPage = await fixture(options).load({ status: 'reviewing', page: 2 });
  const emptyFilter = await fixture({ ...options, noActivityRows: true }).load({
    status: 'results',
  });
  assert.deepEqual(rewards.entries, []);
  assert.equal(secondPage.query.page, 2);
  assert.deepEqual(emptyFilter.entries, []);
  for (const result of [rewards, secondPage, emptyFilter]) {
    assert.deepEqual(result.summary.statusCounts, {
      all: 36,
      submitted: 4,
      reviewing: 26,
      results: 3,
      completed: 2,
      draft: 7,
      withdrawn: 1,
    });
    assert.equal(result.summary.participationCount, 36);
    assert.equal(
      result.summary.provisionalRewardTotals[0].amountUnits,
      '123456789012345678901234567890',
    );
    assert.equal(result.summary.rewardTotals[0].amountUnits, '900719925474099312000');
  }
});

test('All-season pending totals preserve each season unit and decimal precision', async () => {
  const result = await fixture({
    noReward: true,
    noActivityRows: true,
    seasons: [
      season,
      {
        ...season,
        id: 's1',
        slug: 'season-1',
        title: 'Season 1',
        i18n: { title: { ko: 'Season 1' } },
        unitSymbol: 'POINT',
        unitDecimals: 18,
      },
    ],
    projectionRows: [
      {
        kind: 'total',
        seasonId: 's1',
        decisionId: null,
        amountUnits: '999999999999999999999999999999999999',
      },
      {
        kind: 'total',
        seasonId: 's0',
        decisionId: null,
        amountUnits: '900719925474099312345',
      },
    ],
  }).load({ season: 'all', tab: 'rewards' });
  assert.deepEqual(result.summary.provisionalRewardTotals, [
    {
      seasonId: 's0',
      seasonTitle: '시즌 0',
      unitSymbol: 'BOUT',
      unitDecimals: 6,
      amountUnits: '900719925474099312345',
    },
    {
      seasonId: 's1',
      seasonTitle: 'Season 1',
      unitSymbol: 'POINT',
      unitDecimals: 18,
      amountUnits: '999999999999999999999999999999999999',
    },
  ]);
  assert.deepEqual(result.summary.rewardTotals, []);
});

test('FINAL awaiting settlement remains pending in summary until ledger finalization without double counting', async () => {
  const awaiting = await fixture({ noReward: true }).load({ status: 'completed' });
  assert.equal(awaiting.entries[0].submissions[0].decision.stage, 'FINAL');
  assert.equal(
    awaiting.summary.provisionalRewardTotals[0].amountUnits,
    '900719925474099312345',
  );
  assert.deepEqual(awaiting.summary.rewardTotals, []);
  assert.equal(awaiting.summary.statusCounts.completed, 1);
  const settled = await fixture().load({ tab: 'rewards' });
  assert.deepEqual(settled.summary.provisionalRewardTotals, []);
  assert.equal(settled.summary.rewardTotals[0].amountUnits, '900719925474099312000');
});

test('private, rejected and review-open decisions have no pending totals; empty seasons have every zero count', async () => {
  for (const option of [
    { privateDecision: true },
    { rejected: true },
    { beforeReview: true },
  ]) {
    const result = await fixture({ provisional: true, noReward: true, ...option }).load();
    assert.deepEqual(result.summary.provisionalRewardTotals, []);
  }
  const empty = fixture({ empty: true });
  const result = await empty.load({ season: null });
  assert.deepEqual(result.summary.provisionalRewardTotals, []);
  assert.deepEqual(result.summary.statusCounts, {
    all: 0,
    submitted: 0,
    reviewing: 0,
    results: 0,
    completed: 0,
    draft: 0,
    withdrawn: 0,
  });
  assert.equal(
    empty.calls.filter(
      (call) => call.model === 'sql' && call.args.text.includes('viewer_reviewed AS'),
    ).length,
    0,
  );
});

test('summary and page details use one global leaderboard projection before ownership filtering', async () => {
  const f = fixture({ provisional: true, noReward: true });
  const result = await f.load({ status: 'results' });
  const projections = f.calls.filter(
    (call) => call.model === 'sql' && call.args.text.includes('viewer_reviewed AS'),
  );
  assert.equal(projections.length, 1);
  const sql = projections[0].args as Prisma.Sql;
  const shared = reviewedRewardProjectionSql(['s0'], now);
  assert(sql.text.startsWith(shared.text));
  assert.deepEqual(sql.values.slice(0, shared.values.length), shared.values);
  assert.match(sql.text, /SELECT \* FROM reviewed_capped WHERE "beneficiaryActorId" IN/);
  assert.match(
    sql.text,
    /FROM viewer_reviewed GROUP BY "seasonId" HAVING SUM\(amount\) > 0/,
  );
  assert.match(sql.text, /FROM viewer_reviewed WHERE "decisionId" IN/);
  assert.equal(sql.values[shared.values.length], 'alice');
  assert.equal(sql.values.at(-1), 'decision');
  assert.equal(
    result.summary.provisionalRewardTotals[0].amountUnits,
    result.entries[0].submissions[0].projectedReward.amountUnits,
  );
  assert.deepEqual(f.calls.find((call) => call.model === 'transaction')?.args, {
    isolationLevel: 'RepeatableRead',
    timeout: 15000,
  });
});

test('focused submission outside the recent 50 history rows is included with its current result and appeal action', async () => {
  const f = fixture({
    focusedHistoryOutsideLimit: true,
    provisional: true,
    noReward: true,
  });
  const result = await f.load({ submissionId: 'submission' });
  const target = result.entries[0].submissions.find(
    (row: { submissionId: string; isLatest: boolean }) =>
      row.submissionId === 'submission' && row.isLatest,
  );
  assert.equal(result.query.status, 'results');
  assert.equal(target.decision.id, 'decision');
  assert.equal(target.canAppeal, true);
  assert.equal(target.projectedReward.amountUnits, '900719925474099312345');
  assert.equal(result.entries[0].submissions.length, 51);
  assert.equal(result.entries[0].hasMoreSubmissions, true);
  const read = f.calls.find((call) => call.model === 'focusedSubmission')!;
  assert.deepEqual(read.args.where, {
    submissionId: 'submission',
    signalId: 'signal',
    beneficiaryActor: { userId: 'alice' },
    participant: { responsibleActor: { userId: 'alice' } },
    submission: {
      seasonId: { in: ['s0'] },
      participant: { responsibleActor: { userId: 'alice' } },
    },
  });
  assert.deepEqual(read.args.orderBy, { version: 'desc' });
  const existing = fixture({ provisional: true, noReward: true });
  await existing.load({ submissionId: 'submission' });
  assert.equal(
    existing.calls.filter((call) => call.model === 'focusedSubmission').length,
    0,
  );
});

test('delegated activity uses the historical beneficiary snapshot and never the new owner’s mutable post or revision', async () => {
  const f = fixture({ delegated: true, provisional: true, noReward: true });
  const result = await f.load({ submissionId: 'submission' });
  const entry = result.entries[0];
  assert.equal(entry.title, 'Historical delegated title');
  assert.equal(entry.excerpt, 'Historical delegated content');
  assert.equal(entry.revisionVersion, 2);
  assert.equal(entry.submissions[0].canAppeal, true);
  assert.doesNotMatch(JSON.stringify(result), /FUTURE PRIVATE|999/);
  const select = f.calls.find((call) => call.model === 'signal')!.args.select;
  const owner = {
    beneficiaryActor: { userId: 'alice' },
    participant: { responsibleActor: { userId: 'alice' } },
    submission: {
      seasonId: { in: ['s0'] },
      participant: { responsibleActor: { userId: 'alice' } },
    },
  };
  assert.deepEqual(select.submissions.where, owner);
  assert.deepEqual(select._count.select.submissions.where, owner);
});

test('choice participation projects immutable revision labels and public outcomes into activity without changing no-choice responses', async () => {
  const choice = participationChoice({
    selectedOptionId: 'option-b',
    resolution: {
      id: 'result',
      status: 'PROVISIONAL',
      outcome: 'RESOLVED',
      optionId: 'option-a',
      optionKey: 'SEARCH',
      rationale: 'Published choice outcome',
      publishedAt: now.toISOString(),
    },
  });
  const result = await fixture({ choice, provisional: true }).load();
  assert.equal(result.entries[0].choice.selectedOptionId, 'option-b');
  assert.equal(result.entries[0].submissions[0].choice.resolution.optionKey, 'SEARCH');
  assert.equal(result.entries[0].submissions[0].choice.rewardPolicy.mode, 'NEUTRAL');
  const noChoice = await fixture().load();
  assert.equal(Object.hasOwn(noChoice.entries[0], 'choice'), false);
  assert.equal(Object.hasOwn(noChoice.entries[0].submissions[0], 'choice'), false);
  const hidden = await fixture({ choice, hidden: true }).load();
  assert.equal(Object.hasOwn(hidden.entries[0], 'choice'), false);
  assert.equal(Object.hasOwn(hidden.entries[0].submissions[0], 'choice'), false);
  const delegated = await fixture({ choice, delegated: true }).load();
  assert.equal(delegated.entries[0].choice.selectedOptionId, 'option-b');
});
