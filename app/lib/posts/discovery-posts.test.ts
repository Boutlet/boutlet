import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_DISCOVERY_SELECTION,
  discoveryFeedFilter,
  getDiscoverySelection,
  updateDiscoveryParams,
} from './discovery-posts';
import { DiscoveryCursorExpiredError, fetchPostListPage } from './home-posts.api';
import { HOME_POSTS_QUERY, homePostsFilter, homePostsKey } from './home-posts.types';
import {
  BOOKMARK_POSTS_FILTER,
  userPinnedPostsFilter,
  userPostsFilter,
} from './post-list';
const scope = { viewerId: 'viewer', language: 'ko' };

describe('discovery feed selection', () => {
  it('normalizes untrusted URL options and only keeps recruitment-specific filters for recruitment', () => {
    assert.deepEqual(
      getDiscoverySelection(
        new URLSearchParams(
          'type=invalid&topic=other&sort=random&openOnly=true&rewardOnly=true',
        ),
      ),
      DEFAULT_DISCOVERY_SELECTION,
    );
    assert.deepEqual(
      getDiscoverySelection(
        new URLSearchParams(
          'type=recruitment&topic=crypto&sort=popular&openOnly=true&rewardOnly=true',
        ),
      ),
      {
        sort: 'popular',
        type: 'recruitment',
        topic: 'crypto',
        openOnly: true,
        rewardOnly: true,
      },
    );
    assert.equal(
      getDiscoverySelection(new URLSearchParams('category=trading')).topic,
      'crypto',
    );
  });
  it('preserves search while changing filters and clears obsolete cursors and recruitment options', () => {
    const params = updateDiscoveryParams(
      new URLSearchParams(
        'q=비트코인&type=recruitment&category=crypto&openOnly=true&rewardOnly=true&cursor=old',
      ),
      { type: 'signal', sort: 'popular' },
    );
    assert.equal(params.get('q'), '비트코인');
    assert.equal(params.get('topic'), 'crypto');
    for (const key of ['cursor', 'category', 'openOnly', 'rewardOnly'])
      assert.equal(params.has(key), false);
    assert.equal(params.get('sort'), 'popular');
  });
  it('shares the ranking/filter contract across home and search and isolates cache variants', () => {
    const selection = getDiscoverySelection(
      new URLSearchParams('sort=popular&type=signal&topic=ai'),
    );
    const home = homePostsFilter('popular', selection);
    const search = discoveryFeedFilter('search', selection, { keyword: '에이전트' });
    assert.deepEqual(home.discovery, { ...selection, surface: 'home' });
    assert.deepEqual(search.discovery, {
      ...selection,
      surface: 'search',
      keyword: '에이전트',
    });
    assert.notDeepEqual(
      homePostsKey(scope, 'popular', selection),
      homePostsKey(scope, 'popular'),
    );
  });
  it('keeps existing user, pin and bookmark requests on the legacy endpoint', async (t) => {
    const urls: URL[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      urls.push(new URL(String(input), 'https://boutlet.test'));
      return Response.json({
        items: [],
        cursor: null,
        filesById: {},
        meta: { scope, fetchedAt: 100 },
      });
    });
    for (const filter of [
      HOME_POSTS_QUERY,
      userPostsFilter('author'),
      userPinnedPostsFilter('author'),
      BOOKMARK_POSTS_FILTER,
    ]) {
      await fetchPostListPage(scope, null, new AbortController().signal, filter);
    }
    assert(
      urls.every(
        (url) => url.pathname === '/api/posts' && !url.searchParams.has('discovery'),
      ),
    );
  });
  it('reuses scoped cursor-expiration recovery instead of retrying a stale snapshot indefinitely', async (t) => {
    for (const payload of [
      { code: 'DISCOVERY_CURSOR_EXPIRED' },
      { error: { code: 'INVALID_DISCOVERY_CURSOR' } },
    ]) {
      t.mock.method(globalThis, 'fetch', async () =>
        Response.json(payload, { status: 409 }),
      );
      await assert.rejects(
        fetchPostListPage(
          scope,
          'old-cursor',
          new AbortController().signal,
          homePostsFilter('recommended'),
        ),
        DiscoveryCursorExpiredError,
      );
      t.mock.restoreAll();
    }
  });
});
