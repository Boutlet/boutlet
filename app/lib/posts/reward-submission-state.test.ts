import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import {
  isRewardSubmissionClosed,
  postRewardSubmissionSource,
  rewardSubmissionDeadline,
} from './reward-submission-state';

const source = { status: 'OPEN', submissionsCloseAt: '2026-10-20T00:00:00.000Z' };
const cutoff = Date.parse(source.submissionsCloseAt);

it('closes reward intake exactly at the deadline, independently of participation permission', () => {
  assert.equal(isRewardSubmissionClosed(source, cutoff - 1), false);
  assert.equal(isRewardSubmissionClosed(source, cutoff), true);
  assert.equal(isRewardSubmissionClosed(source, cutoff + 1), true);
  assert.equal(isRewardSubmissionClosed(null, cutoff), false);
  assert.equal(
    isRewardSubmissionClosed({ submissionsCloseAt: 'invalid' }, cutoff),
    false,
  );
});

it('honors an earlier season cutoff and explicit review/finalization states', () => {
  const season = { status: 'ACTIVE', submissionsEndAt: '2026-10-19T00:00:00.000Z' };
  const input = { ...source, season };
  const end = Date.parse(season.submissionsEndAt);
  assert.equal(rewardSubmissionDeadline(input), end);
  assert.equal(isRewardSubmissionClosed(input, end - 1), false);
  assert.equal(isRewardSubmissionClosed(input, end), true);
  for (const status of ['REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'])
    assert.equal(isRewardSubmissionClosed({ ...source, status }, cutoff - 1000), true);
  assert.equal(
    isRewardSubmissionClosed(
      { ...source, season: { ...season, status: 'REVIEWING' } },
      end - 1000,
    ),
    true,
  );
});

it('does not reuse a Signal parent or a previous round’s season after recruitment changes', () => {
  assert.equal(
    postRewardSubmissionSource(createPostCardFixture('signal', 'NOTE').boutContext),
    null,
  );
  const context = createPostCardFixture('bout', 'NOTE').boutContext!;
  assert.equal(postRewardSubmissionSource({ ...context, round: null }), null);
  assert.equal(
    postRewardSubmissionSource({ ...context, round: { ...context.round!, ...source } })
      ?.status,
    'OPEN',
  );
});
