import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { PostBoutContext } from '~/common/types/post-bout-context.types';
import {
  createPostCardFixture,
  withPostDetailReward,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import { getPostDetailRewardInfo } from './post-detail-reward-info';

function context() {
  return withPostDetailReward(createPostCardFixture('bout', 'NOTE')).boutContext!;
}

it('accepts the exact displayed Bout round with public conditions, including closed display states', () => {
  const source = context();
  for (const status of [
    'OPEN',
    'REVIEWING',
    'FINALIZING',
    'FINALIZED',
    'CLOSED',
  ] as const) {
    assert.equal(
      getPostDetailRewardInfo({ ...source, round: { ...source.round!, status } }),
      source.rewardInfo,
    );
  }
});

it('accepts only the current Mission reward without inheriting a Bout reward', () => {
  const base = context();
  const source: PostBoutContext = {
    ...base,
    role: 'MISSION',
    mission: { id: 'mission', title: 'Mission', description: null, post: null },
    rewardInfo: {
      ...base.rewardInfo!,
      target: { kind: 'MISSION', id: 'mission', title: 'Mission' },
    },
  };
  assert.equal(getPostDetailRewardInfo(source), source.rewardInfo);
  for (const candidate of [
    { ...source, mission: null },
    { ...source, mission: { ...source.mission!, id: '' } },
    { ...source, rewardInfo: base.rewardInfo },
    {
      ...source,
      rewardInfo: {
        ...source.rewardInfo!,
        target: { kind: 'MISSION' as const, id: 'other-mission', title: 'Other' },
      },
    },
    { ...source, round: { ...source.round!, id: 'replacement-round' } },
  ])
    assert.equal(getPostDetailRewardInfo(candidate), null);
});

it('rejects missing, stale, mistargeted and malformed detail reward data', () => {
  const source = context();
  const bounty = source.rewardInfo!;
  for (const candidate of [
    null,
    undefined,
    { ...source, role: 'SIGNAL' },
    { ...source, role: 'MISSION' },
    { ...source, round: null },
    { ...source, rewardInfo: undefined },
    { ...source, rewardInfo: null },
    {
      ...source,
      round: { ...source.round, budgetUnits: '0' },
      rewardInfo: {
        ...bounty,
        budget: { ...bounty.budget, budgetUnits: '0', displayBudget: '0 R' },
      },
    },
    { ...source, rewardInfo: { ...bounty, id: 'other-round' } },
    {
      ...source,
      rewardInfo: { ...bounty, target: { ...bounty.target, id: 'other-bout' } },
    },
    {
      ...source,
      rewardInfo: { ...bounty, target: { ...bounty.target, kind: 'MISSION' } },
    },
    { ...source, round: { ...source.round, status: 'DRAFT' } },
    { ...source, rewardInfo: { ...bounty, submissionsCloseAt: 'invalid' } },
    { ...source, rewardInfo: { ...bounty, policy: { ...bounty.policy, termsText: 9 } } },
    ...[
      { budgetUnits: '999000000', displayBudget: '999 R' },
      { maxAwardUnits: '121000000', displayMaxAward: '121 R' },
      {
        unitSymbol: 'BOUT',
        displayBudget: '1,000 BOUT',
        displayMaxAward: '120 BOUT',
        displaySeasonParticipantCap: null,
      },
      { unitDecimals: 3, displayBudget: '1,000,000 R', displayMaxAward: '120,000 R' },
      { displayBudget: '999 R' },
    ].map((budget) => ({
      ...source,
      rewardInfo: { ...bounty, budget: { ...bounty.budget, ...budget } },
    })),
    {
      ...source,
      round: { ...source.round, submissionsCloseAt: '2026-10-21T00:00:00.000Z' },
    },
  ]) {
    assert.equal(getPostDetailRewardInfo(candidate as PostBoutContext | null), null);
  }
});
