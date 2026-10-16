import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { postListKey } from '../posts/post-list';
import { channelPostsFilter, getChannelFeedSort } from './channel-feed';

describe('channel feed selection', () => {
  it('normalizes sort URL values to the supported discovery modes', () => {
    assert.equal(getChannelFeedSort('latest'), 'latest');
    assert.equal(getChannelFeedSort('popular'), 'popular');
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
    assert.equal(first.discovery?.surface, 'channel');
    assert.equal(first.discovery?.channelSlug, 'ai-frontier');
    assert.equal(first.discovery?.sort, 'recommended');
    assert.equal(latest.discovery?.sort, 'latest');
    assert.equal(first.excludeBlockedUsers, true);
    assert.equal(latest.excludeBlockedUsers, true);
    assert.equal(first.limit, 20);
  });
});
