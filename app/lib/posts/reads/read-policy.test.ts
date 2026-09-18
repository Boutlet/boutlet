import assert from 'node:assert/strict';
import { it } from 'node:test';

import { ReadDwell, readRequirement } from './read-policy';

const open = { ready: true, truncated: false, expanded: true };
it('requires a rendered full body and applies the same expanded policy in feed, detail and comments', () => {
  assert.deepEqual(readRequirement('NOTE', 'feed', open), {
    source: 'FEED_EXPAND',
    minimumMs: 2000,
  });
  for (const type of ['NOTE', 'ARTICLE']) {
    assert.deepEqual(readRequirement(type, 'comments', open), {
      source: 'COMMENTS_EXPAND',
      minimumMs: 2000,
    });
    assert.deepEqual(readRequirement(type, 'detail', { ...open, expanded: false }), {
      source: 'DETAIL',
      minimumMs: 2000,
    });
    assert.equal(readRequirement(type, 'comments', { ...open, truncated: true }), null);
    assert.equal(readRequirement(type, 'comments', { ...open, ready: false }), null);
  }
  assert.equal(readRequirement('ARTICLE', 'feed', open), null);
  assert.equal(
    readRequirement('ARTICLE', 'comments', { ...open, expanded: false }),
    null,
  );
  assert.equal(readRequirement('REPOST', 'detail', open), null);
});
it('only a fully visible short NOTE can qualify without expansion, after three seconds', () => {
  assert.deepEqual(readRequirement('NOTE', 'feed', { ...open, expanded: false }), {
    source: 'FEED_SHORT',
    minimumMs: 3000,
  });
  assert.deepEqual(readRequirement('NOTE', 'comments', { ...open, expanded: false }), {
    source: 'COMMENTS_SHORT',
    minimumMs: 3000,
  });
});
it('does not combine brief exposure across scrolling, closing a dialog or hiding a tab', () => {
  const dwell = new ReadDwell(2000);
  assert.equal(dwell.update(true, 0), false);
  for (const now of [500, 1000, 1500, 1999]) assert.equal(dwell.update(true, now), false);
  assert.equal(dwell.update(false, 1999), false);
  assert.equal(dwell.update(true, 9000), false);
  for (const now of [9500, 10000, 10500, 10999])
    assert.equal(dwell.update(true, now), false);
  assert.equal(dwell.update(true, 11000), true);
});

it('restarts after browser suspension instead of counting time when no visibility checks ran', () => {
  const dwell = new ReadDwell(2000);
  assert.equal(dwell.update(true, 0), false);
  assert.equal(dwell.update(true, 500), false);
  assert.equal(dwell.update(true, 60000), false);
  for (const now of [60500, 61000, 61500]) assert.equal(dwell.update(true, now), false);
  assert.equal(dwell.update(true, 62000), true);
});
