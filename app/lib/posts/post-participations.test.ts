import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SafePost } from '~/common/types/data.types';

import { fetchPostListPage } from './home-posts.api';
import { postConnectionsFilter } from './post-connections';
import { postListKey } from './post-list';
import {
  isParticipationSource,
  POST_PARTICIPATIONS_LIMIT,
  postParticipationsFilter,
  postParticipationsPath,
} from './post-participations';

test('only Bout and Mission detail posts expose a participation preview', () => {
  for (const role of ['BOUT', 'MISSION', 'SIGNAL', undefined]) {
    const post = { boutContext: role ? { role } : null } as SafePost;
    assert.equal(isParticipationSource(post), role === 'BOUT' || role === 'MISSION');
  }
});

test('preview uses the full connected Signal list policy with an independent three-item cache', () => {
  const scope = { viewerId: 'viewer', language: 'ko' };
  const filter = postParticipationsFilter('source');
  assert.equal(POST_PARTICIPATIONS_LIMIT, 3);
  assert.deepEqual(filter, { ...postConnectionsFilter('source', 'signal'), limit: 3 });
  assert.equal(filter.discovery, undefined);
  const key = postListKey(scope, filter);
  for (const other of [
    postListKey(scope, postConnectionsFilter('source', 'signal')),
    postListKey(scope, postParticipationsFilter('other')),
    postListKey({ ...scope, viewerId: null }, filter),
    postListKey({ ...scope, language: 'ja' }, filter),
  ])
    assert.notDeepEqual(key, other);
  assert.equal(
    postParticipationsPath('post/id'),
    '/posts/post%2Fid/connections?type=signal',
  );
});

test('cached detail visits request the same three latest Signals through the existing API', async (t) => {
  const scope = { viewerId: 'viewer', language: 'ja' };
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _options?: RequestInit) =>
      Response.json({ items: [], cursor: null, meta: { scope, fetchedAt: 100 } }),
  );
  await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    postParticipationsFilter('source'),
  );
  const [url, options] = fetch.mock.calls[0].arguments;
  const params = new URL(String(url), 'https://test.invalid').searchParams;
  assert.equal(params.get('connectedToPostId'), 'source');
  assert.equal(params.get('connectedPostType'), 'signal');
  assert.equal(params.get('limit'), '3');
  assert.equal(params.get('orderBy'), 'desc');
  assert.equal(params.get('excludeBlockedUsers'), 'true');
  assert.equal(options?.cache, 'no-store');
});
