import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { postListKey } from '../posts/post-list';
import { channelPostsFilter, getChannelFeedSort } from './channel-feed';

describe('channel feed selection', () => {
  it('normalizes sort URL values to the two supported modes', () => {
    assert.equal(getChannelFeedSort('latest'), 'latest');
    for (const value of [null, '', 'recommended', 'asc', 'LATEST'])
      assert.equal(getChannelFeedSort(value), 'recommended');
  });

  it('isolates infinite-feed caches by selected channel and sort mode', () => {
    const scope = { viewerId: 'viewer', language: 'ko' };
    const first = channelPostsFilter('ai-frontier', 'recommended');
    const latest = channelPostsFilter('ai-frontier', 'latest');
    const second = channelPostsFilter('dev-hub', 'recommended');
    assert.notDeepEqual(postListKey(scope, first), postListKey(scope, latest));
    assert.notDeepEqual(postListKey(scope, first), postListKey(scope, second));
    assert.equal(first.orderBy, 'weekly-engagement-desc');
    assert.equal(latest.orderBy, 'desc');
    assert.equal(first.excludeBlockedUsers, true);
    assert.equal(latest.excludeBlockedUsers, true);
    assert.equal(first.limit, 20);
  });
});
