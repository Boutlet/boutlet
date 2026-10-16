import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { postListKey } from '../posts/post-list';
import {
  channelPostsFilter,
  getChannelFeedSelection,
  getChannelFeedSort,
  updateChannelFeedParams,
} from './channel-feed';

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

describe('channel post-type filters', () => {
  it('ignores old topic and recruitment options on a direct channel URL', () => {
    for (const topicParam of ['topic=ai', 'category=trading']) {
      const selection = getChannelFeedSelection(
        new URLSearchParams(
          `${topicParam}&type=recruitment&sort=popular&openOnly=true&rewardOnly=true`,
        ),
      );
      assert.deepEqual(selection, {
        sort: 'popular',
        type: 'recruitment',
        topic: 'all',
        openOnly: false,
        rewardOnly: false,
      });
    }
  });

  it('does not retain invisible filters in pagination queries or cache keys', () => {
    const withOldFilters = channelPostsFilter('ai-frontier', 'latest', {
      sort: 'latest',
      type: 'recruitment',
      topic: 'crypto',
      openOnly: true,
      rewardOnly: true,
    });
    const cleanSelection = getChannelFeedSelection(
      new URLSearchParams('type=recruitment'),
    );
    const clean = channelPostsFilter('ai-frontier', 'latest', cleanSelection);
    assert.deepEqual(withOldFilters, clean);
    assert.notDeepEqual(clean, channelPostsFilter('ai-frontier', 'latest'));
  });

  it('clears obsolete options and cursors when the channel type or order changes', () => {
    const params = updateChannelFeedParams(
      new URLSearchParams(
        'topic=ai&category=crypto&openOnly=true&rewardOnly=true&type=recruitment&cursor=old&sort=latest&layout=list',
      ),
      { type: 'signal' },
    );
    for (const key of ['topic', 'category', 'openOnly', 'rewardOnly', 'cursor']) {
      assert.equal(params.has(key), false);
    }
    assert.equal(params.get('type'), 'signal');
    assert.equal(params.get('sort'), 'latest');
    assert.equal(params.get('layout'), 'list');
  });
});
