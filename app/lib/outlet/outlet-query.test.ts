import assert from 'node:assert/strict';
import { it } from 'node:test';

import { outletQueryParams, readOutletFilters } from './outlet-query';

it('round trips filters while resetting the old page for a new search', () => {
  const filters = readOutletFilters(
    new URLSearchParams(
      'type=service&q=%20research%20&category=crypto&sort=price-asc&maxPrice=12.05&hideOwned=1&cursor=old',
    ),
  );
  const params = outletQueryParams(filters);
  assert.equal(params.has('cursor'), false);
  assert.equal(params.get('q'), 'research');
  assert.equal(params.get('type'), 'service');
  assert.equal(params.get('maxPrice'), '12.05');
  assert.deepEqual(readOutletFilters(params), filters);
});

it('rejects malformed prices, oversized queries and unsupported filters before fetching', () => {
  for (const query of [
    'maxPrice=-1',
    'maxPrice=1e3',
    'category=private',
    'sort=random',
    'type=hidden',
    'hideOwned=maybe',
    `q=${'a'.repeat(121)}`,
  ])
    assert.throws(() => readOutletFilters(new URLSearchParams(query)));
});

it('uses rank by default and supports every product sort while the library remains chronological', () => {
  assert.equal(readOutletFilters(new URLSearchParams()).sort, 'rank');
  assert.equal(
    outletQueryParams(readOutletFilters(new URLSearchParams())).has('sort'),
    false,
  );
  for (const sort of ['rank', 'price-asc', 'price-desc', 'sales', 'latest']) {
    assert.equal(readOutletFilters(new URLSearchParams({ sort })).sort, sort);
    assert.equal(readOutletFilters(new URLSearchParams({ sort }), true).sort, 'latest');
  }
});
