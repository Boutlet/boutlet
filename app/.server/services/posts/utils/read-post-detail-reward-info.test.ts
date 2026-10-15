import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Prisma } from '@prisma/client';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';

import { readPostDetailRewardInfo } from './read-post-detail-reward-info';

const now = new Date('2026-10-13T12:00:00.000Z');
const past = new Date('2026-10-12T12:00:00.000Z');
const future = new Date('2026-10-14T12:00:00.000Z');
const later = new Date('2026-10-15T12:00:00.000Z');
function context(overrides: Partial<PostBoutContext> = {}): PostBoutContext {
  return {
    role: 'BOUT',
    topic: { id: 'bout', title: 'Bout content', summary: null, post: null },
    mission: null,
    season: { id: 'season', ordinal: 0, name: 'Season 0' },
    round: {
      id: 'reward',
      title: 'Reward',
      status: 'OPEN',
      submissionsCloseAt: future.toISOString(),
      budgetUnits: '1000000000',
      maxAwardUnits: '1250000',
      unitSymbol: 'BOUT',
      unitDecimals: 6,
    },
    signalCount: 0,
    contributionDelta: null,
    evidenceCount: null,
    references: [],
    ...overrides,
  };
}
function round(): any {
  return {
    id: 'reward',
    boutId: 'bout',
    missionId: null,
    seasonId: 'season',
    seasonBoutId: 'selection',
    activePolicyVersionId: 'policy',
    title: 'Recruitment',
    description: 'A public request',
    status: 'OPEN',
    opensAt: past,
    submissionsCloseAt: future,
    reviewsCloseAt: later,
    budgetUnits: new Prisma.Decimal('1000000000'),
    maxAwardUnits: new Prisma.Decimal('1250000'),
    awardEnvironment: 'TESTNET',
    seasonBout: {
      id: 'selection',
      boutId: 'bout',
      seasonId: 'season',
      status: 'ACTIVE',
      season: {
        id: 'season',
        title: 'Season 0',
        description: 'Season details',
        status: 'ACTIVE',
        startsAt: past,
        submissionsEndAt: future,
        reviewsEndAt: later,
        unitSymbol: 'BOUT',
        unitDecimals: 6,
        privateAudit: 'PRIVATE_SEASON',
      },
    },
    activePolicyVersion: {
      id: 'policy',
      bountyId: 'reward',
      seasonId: 'season',
      missionIdSnapshot: null,
      seasonPolicyVersionId: 'season-policy',
      publishedAt: past,
      rubric: { description: 'Public scoring', private: 'PRIVATE_RUBRIC' },
      eligibilityRules: { secret: 'PRIVATE_ELIGIBILITY' },
      deliverableSnapshot: {},
      minimumScoreBps: 6000,
      requireEvidence: false,
      minimumEvidenceCount: 0,
      appealWindowSeconds: 259200,
      policyHash: 'PRIVATE_POLICY_HASH',
      seasonPolicyVersion: {
        id: 'season-policy',
        seasonId: 'season',
        publishedAt: past,
        termsText: 'Published terms',
        participantCapUnits: new Prisma.Decimal('5000000'),
        eligibilityRules: {},
        privateAudit: 'PRIVATE_POLICY_AUDIT',
      },
    },
    creatorActor: { userId: 'PRIVATE_CREATOR' },
  };
}
function reader(value: ReturnType<typeof round> | null) {
  const calls: any[] = [];
  return {
    calls,
    bounty: {
      findUnique: async (args: any) => {
        calls.push(args);
        return value;
      },
    },
  };
}

async function read(value: any, source = context()) {
  const f = reader(value);
  return readPostDetailRewardInfo(f as never, source, now);
}

test('Bout detail exposes the exact displayed reward with only the compose public condition DTO', async () => {
  const f = reader(round());
  const info = await readPostDetailRewardInfo(f as never, context(), now);
  assert.equal(info?.id, 'reward');
  assert.deepEqual(info?.target, { kind: 'BOUT', id: 'bout', title: 'Bout content' });
  assert.equal(info?.budget.displayBudget, '1,000 BOUT');
  assert.equal(info?.budget.displayMaxAward, '1.25 BOUT');
  assert.equal(info?.budget.displaySeasonParticipantCap, '5 BOUT');
  assert.equal(info?.season?.description, 'Season details');
  assert.equal(info?.policy.termsText, 'Published terms');
  const serialized = JSON.stringify(info);
  assert.equal(serialized.includes('PRIVATE_'), false);
  assert.deepEqual(f.calls[0].where.id, 'reward');
  assert.equal(f.calls[0].where.boutId, 'bout');
  assert.equal(f.calls[0].where.missionId, null);
  assert.equal(f.calls[0].where.seasonId, 'season');
  assert.deepEqual(f.calls[0].where.activePolicyVersion, {
    publishedAt: { not: null, lte: now },
    seasonPolicyVersion: { publishedAt: { not: null, lte: now } },
  });
  assert.equal(f.calls[0].select.creatorActor, undefined);
  assert.equal(f.calls[0].select.activePolicyVersion.select.policyHash, undefined);
});

test('missing context, round, season or Mission target and Signal details never query reward conditions', async () => {
  for (const source of [
    null,
    context({ round: null }),
    context({ season: null }),
    context({ role: 'MISSION' }),
    context({ role: 'SIGNAL' }),
  ]) {
    const f = reader(round());
    assert.equal(await readPostDetailRewardInfo(f as never, source, now), null);
    assert.equal(f.calls.length, 0);
  }
});

test('Mission details expose their exact public reward without inheriting the parent Bout reward', async () => {
  const source = context({
    role: 'MISSION',
    mission: { id: 'mission', title: 'Mission content', description: null, post: null },
  });
  const value = round();
  value.missionId = 'mission';
  value.activePolicyVersion.missionIdSnapshot = 'mission';
  const f = reader(value);
  const info = await readPostDetailRewardInfo(f as never, source, now);
  assert.deepEqual(info?.target, {
    kind: 'MISSION',
    id: 'mission',
    title: 'Mission content',
  });
  assert.equal(info?.id, source.round!.id);
  assert.equal(f.calls[0].where.missionId, 'mission');
  assert.equal(f.calls[0].where.boutId, source.topic.id);
  assert.equal(await read(round(), source), null);
  for (const mutate of [
    (r: any) => (r.missionId = 'another-mission'),
    (r: any) => (r.activePolicyVersion.missionIdSnapshot = null),
    (r: any) => (r.activePolicyVersion.missionIdSnapshot = 'another-mission'),
    (r: any) => (r.activePolicyVersion.publishedAt = null),
    (r: any) => (r.budgetUnits = new Prisma.Decimal('1000000001')),
  ]) {
    const mismatch = round();
    mismatch.missionId = 'mission';
    mismatch.activePolicyVersion.missionIdSnapshot = 'mission';
    mutate(mismatch);
    assert.equal(await read(mismatch, source), null);
  }
});

test('closed recruitment still displays its published original conditions without an eligible-participant lookup', async () => {
  for (const status of ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED']) {
    for (const seasonStatus of ['ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED']) {
      const value = round();
      value.status = status;
      value.submissionsCloseAt = past;
      value.seasonBout.status = 'CLOSED';
      value.seasonBout.season.status = seasonStatus;
      value.seasonBout.season.submissionsEndAt = past;
      const source = context();
      source.round!.status = 'CLOSED';
      source.round!.submissionsCloseAt = past.toISOString();
      const info = await read(value, source);
      assert.equal(info?.id, 'reward', `${status}/${seasonStatus}`);
    }
  }
});

test('draft, canceled, future or nonpublic season/selection rounds never expose conditions', async () => {
  for (const mutate of [
    (r: any) => (r.status = 'DRAFT'),
    (r: any) => (r.status = 'CANCELED'),
    (r: any) => (r.opensAt = future),
    (r: any) => (r.seasonBout.status = 'NOMINATED'),
    (r: any) => (r.seasonBout.status = 'REMOVED'),
    (r: any) => (r.seasonBout.season.status = 'DRAFT'),
    (r: any) => (r.seasonBout.season.status = 'SCHEDULED'),
    (r: any) => (r.seasonBout.season.status = 'CANCELED'),
    (r: any) => (r.seasonBout.season.startsAt = future),
  ]) {
    const value = round();
    mutate(value);
    assert.equal(await read(value), null);
  }
});

test('a removed or replaced round does not fall back to another recruitment', async () => {
  assert.equal(await read(null), null);
  const value = round();
  value.id = 'another-round';
  assert.equal(await read(value), null);
});

test('round, selection, season and policy target links are independently verified', async () => {
  for (const mutate of [
    (r: any) => (r.boutId = 'another-bout'),
    (r: any) => (r.missionId = 'mission'),
    (r: any) => (r.seasonId = 'another-season'),
    (r: any) => (r.seasonBout.id = 'another-selection'),
    (r: any) => (r.seasonBout.boutId = 'another-bout'),
    (r: any) => (r.seasonBout.seasonId = 'another-season'),
    (r: any) => (r.seasonBout.season.id = 'another-season'),
    (r: any) => (r.activePolicyVersion.id = 'another-policy'),
    (r: any) => (r.activePolicyVersion.bountyId = 'another-round'),
    (r: any) => (r.activePolicyVersion.seasonId = 'another-season'),
    (r: any) => (r.activePolicyVersion.missionIdSnapshot = 'mission'),
    (r: any) => (r.activePolicyVersion.seasonPolicyVersion.id = 'another-policy'),
    (r: any) => (r.activePolicyVersion.seasonPolicyVersion.seasonId = 'another-season'),
  ]) {
    const value = round();
    mutate(value);
    assert.equal(await read(value), null);
  }
});

test('unpublished or future bounty and season policies never expose condition prose', async () => {
  for (const mutate of [
    (r: any) => (r.activePolicyVersion = null),
    (r: any) => (r.activePolicyVersion.publishedAt = null),
    (r: any) => (r.activePolicyVersion.publishedAt = future),
    (r: any) => (r.activePolicyVersion.seasonPolicyVersion.publishedAt = null),
    (r: any) => (r.activePolicyVersion.seasonPolicyVersion.publishedAt = future),
  ]) {
    const value = round();
    mutate(value);
    assert.equal(await read(value), null);
  }
});

test('changed amounts or denomination do not display conditions inconsistent with the card amount', async () => {
  for (const mutate of [
    (r: any) => (r.budgetUnits = new Prisma.Decimal('1000000001')),
    (r: any) => (r.maxAwardUnits = new Prisma.Decimal('1250001')),
    (r: any) => (r.submissionsCloseAt = later),
    (r: any) => (r.seasonBout.season.unitSymbol = 'OTHER'),
    (r: any) => (r.seasonBout.season.unitDecimals = 9),
  ]) {
    const value = round();
    mutate(value);
    assert.equal(await read(value), null);
  }
});

test('unexpected database failures are not hidden as missing reward conditions', async () => {
  await assert.rejects(
    readPostDetailRewardInfo(
      {
        bounty: {
          findUnique: async () => {
            throw new Error('database unavailable');
          },
        },
      } as never,
      context(),
      now,
    ),
    /database unavailable/,
  );
});

test('public reward reads project only supported season terms translations', async () => {
  const value = round();
  value.activePolicyVersion.seasonPolicyVersion.i18n = {
    termsText: {
      en: '  Published English terms  ',
      ja: '\n公開された日本語の規約\n',
      ko: '  공개된 한국어 약관  ',
      fr: 'PRIVATE_UNSUPPORTED_LOCALE',
    },
    eligibilityRules: { ko: 'PRIVATE_POLICY_TRANSLATION' },
    internal: 'PRIVATE_TRANSLATION_METADATA',
  };
  const f = reader(value);
  const info = await readPostDetailRewardInfo(f as never, context(), now);
  assert.equal(
    f.calls[0].select.activePolicyVersion.select.seasonPolicyVersion.select.i18n,
    true,
  );
  assert.equal(info?.policy.termsText, 'Published terms');
  assert.deepEqual(info?.policy.termsTextI18n, {
    en: 'Published English terms',
    ja: '公開された日本語の規約',
    ko: '공개된 한국어 약관',
  });
  assert.equal(JSON.stringify(info).includes('PRIVATE_'), false);
  assert.equal(
    value.activePolicyVersion.seasonPolicyVersion.i18n.termsText.en,
    '  Published English terms  ',
  );
});

test('missing or malformed terms translations preserve original-only reward conditions', async () => {
  for (const i18n of [
    undefined,
    null,
    [],
    { termsText: [] },
    { termsText: { en: 42, ja: null, ko: ' \n\t ', fr: 'Unsupported terms' } },
    { termsText: { en: 'a'.repeat(50_001) } },
  ]) {
    const value = round();
    value.activePolicyVersion.seasonPolicyVersion.i18n = i18n;
    const info = await read(value);
    assert.equal(info?.policy.termsText, 'Published terms');
    assert.equal(Object.hasOwn(info!.policy, 'termsTextI18n'), false);
  }
  const value = round();
  value.activePolicyVersion.seasonPolicyVersion.i18n = {
    termsText: { en: 'a'.repeat(50_000), ja: {}, ko: '한국어 약관' },
  };
  assert.deepEqual((await read(value))?.policy.termsTextI18n, {
    en: 'a'.repeat(50_000),
    ko: '한국어 약관',
  });
});
