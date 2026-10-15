import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Prisma } from '@prisma/client';
import ts from 'typescript';

import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';
import { ACTIVITY_PAGE_SIZE } from '~/lib/activity/queries';
import type { ActivityQuery } from '~/lib/activity/types';
import { signalComposePath } from '~/lib/posts/compose/signal-compose';

import { activityRowsSql, effectiveActivityRewardsSql } from './activity-policy';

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
}: {
  hidden?: boolean;
  privateDecision?: boolean;
  noReward?: boolean;
  zeroAllocation?: boolean;
  empty?: boolean;
  translated?: boolean;
} = {}) {
  const calls: Array<{ model: string; args: any }> = [];
  const signal = {
    ...ownSignal,
    revisions: [{ version: 2 }],
    _count: { submissions: 51 },
    submissions: [
      {
        id: 'v2',
        version: 2,
        submittedAt: now,
        signalRevision: { version: 2 },
        submission: {
          latestVersion: 2,
          seasonId: 's0',
          bounty: {
            title: 'round',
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
  const record = (model: string, result: any) => (args: any) => {
    calls.push({ model, args });
    return Promise.resolve(result);
  };
  const tx = {
    season: { findMany: record('season', empty ? [] : [season]) },
    signal: { findMany: record('signal', [signal]) },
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
      if (sql.text.includes('GROUP BY status'))
        return empty
          ? []
          : [
              { status: 'completed', count: 1n },
              { status: 'draft', count: 2n },
            ];
      if (sql.text.includes('SUM(amount)'))
        return empty || noReward
          ? []
          : [{ seasonId: 's0', amountUnits: '900719925474099312000', count: 1n }];
      if (sql.text.includes('SELECT * FROM activity_rows'))
        return empty
          ? []
          : [{ id: 'signal', kind: 'signal', status: 'completed', updatedAt: now }];
      return empty || noReward ? [] : [{ id: 'reward' }];
    },
  };
  const mocks: Record<string, unknown> = {
    '@prisma/client': { Prisma },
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
    '~/common/utils/post-preview-i18n': { projectPostPreviewI18n },
    '~/lib/activity/queries': { ACTIVITY_PAGE_SIZE },
    '~/lib/posts/compose/signal-compose': { signalComposePath },
    './activity-policy': { activityRowsSql, effectiveActivityRewardsSql },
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
  assert.deepEqual(selection.args.where.authorActor, { userId: 'alice' });
  assert.equal(selection.args.select.submissions.take, 50);
  assert.equal(selection.args.select.submissions.select.decisions.where.stage, 'FINAL');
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
