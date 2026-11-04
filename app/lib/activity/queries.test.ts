import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseActivityQuery } from './queries';

test('defaults to current season and submitted participation; explicit All preserves free participation', () => {
  assert.deepEqual(parseActivityQuery(new URLSearchParams()), {
    season: null,
    tab: 'participation',
    status: 'all',
    page: 1,
  });
  assert.deepEqual(
    parseActivityQuery(new URLSearchParams('season=all&status=draft&page=3')),
    { season: 'all', tab: 'participation', status: 'draft', page: 3 },
  );
  assert.deepEqual(
    parseActivityQuery(new URLSearchParams('season=season-0&tab=rewards&userId=another')),
    { season: 'season-0', tab: 'rewards', status: 'all', page: 1 },
  );
});
test('bounds malformed or duplicate query state before database reads', () => {
  for (const query of [
    'season=a&season=b',
    'page=0',
    'page=-1',
    'page=1.5',
    'page=1000001',
    'tab=all',
    'status=secret',
    'season=../a',
    'season=a%27',
    'status=all&status=draft',
  ])
    assert.equal(parseActivityQuery(new URLSearchParams(query)), null, query);
});

test('review results is a routable participation filter', () => {
  assert.equal(
    parseActivityQuery(new URLSearchParams('status=results'))?.status,
    'results',
  );
});

test('activity notification focus is bounded, exclusive and independent of a viewer parameter', () => {
  assert.equal(
    parseActivityQuery(new URLSearchParams('submissionId=s_1&userId=other'))
      ?.submissionId,
    's_1',
  );
  assert.equal(parseActivityQuery(new URLSearchParams('rewardId=r_1'))?.rewardId, 'r_1');
  for (const params of [
    'submissionId=',
    'submissionId=../../x',
    'rewardId=a&rewardId=b',
    'submissionId=a&rewardId=b',
    `rewardId=${'x'.repeat(129)}`,
  ])
    assert.equal(parseActivityQuery(new URLSearchParams(params)), null, params);
});
