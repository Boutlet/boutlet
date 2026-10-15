import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatLeaderboardAmount, parseLeaderboardQuery } from './queries';

test('parses bounded season and pagination, normalizing legacy nearby links without trusting viewer URL fields', () => {
  assert.deepEqual(parseLeaderboardQuery(new URLSearchParams()), {
    season: null,
    view: 'all',
    page: 1,
  });
  assert.deepEqual(
    parseLeaderboardQuery(
      new URLSearchParams('season=season-0&view=all&page=25&userId=other'),
    ),
    { season: 'season-0', view: 'all', page: 25 },
  );
  assert.deepEqual(parseLeaderboardQuery(new URLSearchParams('view=nearby&page=12')), {
    season: null,
    view: 'all',
    page: 1,
  });
  for (const query of [
    'season=../draft',
    'season=season_0',
    `season=${'a'.repeat(81)}`,
    'view=private',
    'page=0',
    'page=-1',
    'page=1.5',
    'page=1e6',
    'page=1000001',
    'page=1&page=2',
    'season=public&season=draft',
    'view=all&view=nearby',
  ])
    assert.equal(parseLeaderboardQuery(new URLSearchParams(query)), null, query);
});

test('formats the exact ledger amount beyond Number safe integer precision in every supported locale', () => {
  for (const locale of ['ko', 'en', 'ja']) {
    assert.equal(formatLeaderboardAmount('1480000000', 6, locale), '1,480');
    assert.equal(formatLeaderboardAmount('1234567', 6, locale), '1.234567');
    assert.equal(
      formatLeaderboardAmount('900719925474099312345678901234567891', 18, locale),
      '900,719,925,474,099,312.345678901234567891',
    );
    assert.equal(formatLeaderboardAmount('1', 18, locale), '0.000000000000000001');
    assert.equal(formatLeaderboardAmount('000000', 6, locale), '0');
    assert.equal(formatLeaderboardAmount('123000', 0, locale), '123,000');
  }
});

test('rejects invalid amounts or precision instead of displaying an inaccurate balance', () => {
  for (const units of ['', '-1', '1.5', '1e10', 'NaN'])
    assert.throws(() => formatLeaderboardAmount(units, 6, 'en'), RangeError);
  for (const decimals of [-1, 19, 1.5, NaN, Infinity])
    assert.throws(() => formatLeaderboardAmount('100', decimals, 'en'), RangeError);
});
