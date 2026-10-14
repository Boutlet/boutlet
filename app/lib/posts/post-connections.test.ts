import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { fetchPostListPage } from './home-posts.api';
import {
  connectedPostsPath,
  getPostConnectionsParams,
  postConnectionsFilter,
  PostConnectionsUnavailableError,
} from './post-connections';
import { postListKey } from './post-list';

const scope = { viewerId: 'reader', language: 'ko' };

test('connection filters isolate sources, types, ordering, viewer and language caches', () => {
  const client = new QueryClient();
  const filters = postConnectionsFilter('source');
  const keys = [
    postListKey(scope),
    postListKey(scope, filters),
    postListKey(scope, postConnectionsFilter('other')),
    postListKey(scope, postConnectionsFilter('source', 'signal')),
    postListKey(scope, postConnectionsFilter('source', 'all', 'oldest')),
    postListKey({ ...scope, viewerId: null }, filters),
    postListKey({ ...scope, language: 'ja' }, filters),
  ];
  try {
    keys.forEach((key, index) => client.setQueryData(key, index));
    assert.equal(client.getQueryCache().getAll().length, keys.length);
  } finally {
    client.clear();
  }
});

test('shared list transport preserves connection filters through pagination', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _options?: RequestInit) =>
      Response.json({ items: [], cursor: null, meta: { scope, fetchedAt: 100 } }),
  );
  await fetchPostListPage(
    scope,
    'opaque+/=',
    new AbortController().signal,
    postConnectionsFilter('source', 'quote', 'oldest'),
  );
  const [url, options] = fetch.mock.calls[0].arguments;
  const params = new URL(String(url), 'https://test.invalid').searchParams;
  assert.equal(params.get('connectedToPostId'), 'source');
  assert.equal(params.get('connectedPostType'), 'quote');
  assert.equal(params.get('orderBy'), 'asc');
  assert.equal(params.get('cursor'), 'opaque+/=');
  assert.equal(params.get('excludeBlockedUsers'), 'true');
  assert.equal(options?.cache, 'no-store');
  assert.equal(
    new Headers(options?.headers).get('X-Boutlet-List-Scope'),
    JSON.stringify(scope),
  );
});

test('route parameters default safely without mixing post language paths', () => {
  assert.equal(connectedPostsPath('post/id'), '/posts/post%2Fid/connections');
  assert.deepEqual(
    getPostConnectionsParams(new URLSearchParams('type=unknown&sort=wrong')),
    { type: 'all', sort: 'latest' },
  );
  assert.deepEqual(
    getPostConnectionsParams(new URLSearchParams('type=mission&sort=oldest')),
    { type: 'mission', sort: 'oldest' },
  );
});

test('unavailable original rejects connected page refresh instead of preserving a stale success', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 404 }),
  );
  for (const status of [403, 404]) {
    fetch.mock.mockImplementation(async () => new Response(null, { status }));
    await assert.rejects(
      fetchPostListPage(
        scope,
        null,
        new AbortController().signal,
        postConnectionsFilter('source'),
      ),
      PostConnectionsUnavailableError,
    );
  }
});
