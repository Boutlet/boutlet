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

test('preview keeps direct Signal policy with its own recommended three-item cache', () => {
  const scope = { viewerId: 'viewer', language: 'ko' };
  const filter = postParticipationsFilter('source');
  assert.equal(POST_PARTICIPATIONS_LIMIT, 3);
  assert.deepEqual(filter, {
    ...postConnectionsFilter('source', 'signal'),
    participationPreview: true,
    limit: 3,
  });
  assert.equal(filter.discovery, undefined);
  const key = postListKey(scope, filter);
  for (const other of [
    postListKey(scope, postConnectionsFilter('source', 'signal')),
    postListKey(scope, { ...postConnectionsFilter('source', 'signal'), limit: 3 }),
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

test('cached detail visits request the same recommended preview through its scoped resource', async (t) => {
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
  assert.equal(
    new URL(String(url), 'https://test.invalid').pathname,
    '/resources/post-participations',
  );
  assert.equal(params.get('postId'), 'source');
  assert.equal(params.size, 1);
  assert.equal(options?.cache, 'no-store');
});

test('the recommendation resource retains flattened post resources and source access errors', async (t) => {
  const scope = { viewerId: 'viewer', language: 'ko' };
  const resource = { file: { id: 'file', url: '/signed-file' } };
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      items: [{ id: 'signal' }],
      cursor: null,
      totalCount: 7,
      filesById: resource,
      meta: { scope, fetchedAt: 100 },
    }),
  );
  const page = await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    postParticipationsFilter('source'),
  );
  assert.deepEqual(page.resources.filesById, resource);
  assert.equal(page.totalCount, 7);
  assert.equal(page.nextCursor, null);
  fetch.mock.mockImplementation(async () =>
    Response.json({ error: 'unavailable' }, { status: 404 }),
  );
  await assert.rejects(
    fetchPostListPage(
      scope,
      null,
      new AbortController().signal,
      postParticipationsFilter('source'),
    ),
    { name: 'PostConnectionsUnavailableError' },
  );
});

test('recommended previews do not accidentally paginate or send their marker to the general API', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('must not fetch');
  });
  await assert.rejects(
    fetchPostListPage(
      { viewerId: null, language: 'en' },
      'cursor',
      new AbortController().signal,
      postParticipationsFilter('source'),
    ),
    /without pagination/,
  );
  assert.equal(fetch.mock.calls.length, 0);
});
