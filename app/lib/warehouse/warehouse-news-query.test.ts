import assert from 'node:assert/strict';
import { it } from 'node:test';

import { newsCursorFixture } from '../../../tests/fixtures/warehouse-news';
import { formatNewsQuery } from './warehouse-news-query';

it('serializes every supported news filter once, preserving opaque cursors and repeated arrays', () => {
  const args = {
    orderBy: 'top' as const,
    limit: 20,
    cursor: `${newsCursorFixture}+/=`,
    lang: 'ja' as const,
    symbols: ['BTC', 'TOKEN+USD'],
    categories: ['goodNews', 'listing'],
    tags: ['news', 'crypto'],
    direction: 'up' as const,
    urgency: 0,
    keyword: '日本語 & bitcoin + 10%',
    from: 0,
    to: 1793838600000,
  };
  const query = new URLSearchParams(formatNewsQuery(args));
  for (const [key, value] of Object.entries(args)) {
    assert.deepEqual(
      query.getAll(key),
      (Array.isArray(value) ? value : [value]).map(String),
    );
  }
  assert.equal(query.has('visibility'), false);
});

it('omits absent cursors instead of sending null and preserves all direction values', () => {
  assert.equal(formatNewsQuery({ cursor: null, limit: undefined, symbols: [] }), '');
  for (const direction of ['up', 'down', 'neutral'] as const) {
    assert.equal(
      new URLSearchParams(formatNewsQuery({ direction })).get('direction'),
      direction,
    );
  }
});
