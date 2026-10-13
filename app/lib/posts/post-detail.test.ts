import assert from 'node:assert/strict';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { serializeListValue } from '~/.server/services/posts/home-posts.dto';
import { createPostCardFixture } from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';

import {
  consumePostDetailReload,
  forcePostDetailReload,
  postDetailKey,
  postDetailOptions,
  toPostDetailPage,
} from './post-detail';
test('detail resources use the same one-page post cache as feed actions', () => {
  const result = toPostDetailPage(
    {
      post: { id: 'post' },
      codeHtmlsById: { code: 'html' },
      paywallsByKey: { locked: { id: 'wall' } },
    },
    'post',
  );
  assert.equal(result.nextCursor, null);
  assert.deepEqual(result.resources.codeHtmlsByPostId, { post: { code: 'html' } });
  assert.deepEqual(result.resources.paywallsByPostId, {
    post: { locked: { id: 'wall' } },
  });
  assert.deepEqual(
    postDetailKey({ viewerId: null, language: 'ko' }, 'post').slice(0, 2),
    ['lists', 'posts'],
  );
});
test('missing or mismatched detail cannot seed another post cache', () => {
  assert.throws(() => toPostDetailPage({ post: null }, 'post'));
  assert.throws(() => toPostDetailPage({ post: { id: 'other' } }, 'post'));
});

test('detail revalidation bypasses the old locale cache once and stays isolated per client', () => {
  const current = new QueryClient();
  const other = new QueryClient();
  assert.equal(consumePostDetailReload(current), false);
  forcePostDetailReload(current);
  assert.equal(consumePostDetailReload(other), false);
  assert.equal(consumePostDetailReload(current), true);
  assert.equal(consumePostDetailReload(current), false);
  assert.notDeepEqual(
    postDetailKey({ viewerId: null, language: 'en' }, 'post'),
    postDetailKey({ viewerId: null, language: 'ko' }, 'post'),
  );
});

test('detail cache reload renews an expired visitor cookie before retrying the same GET', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const responses = [
    Response.json({ error: { code: 'WEB_SESSION_REQUIRED' } }, { status: 401 }),
    new Response(null, { status: 204 }),
    Response.json({ post: { id: 'post/id' }, filesById: { file: { id: 'file' } } }),
  ];
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (..._args: Parameters<typeof globalThis.fetch>) => responses.shift()!,
  );
  const data = await client.fetchInfiniteQuery(
    postDetailOptions(client, { viewerId: null, language: 'ko' }, 'post/id'),
  );
  assert.equal(data.pages[0].items[0].id, 'post/id');
  assert.deepEqual(data.pages[0].resources.filesById, { file: { id: 'file' } });
  assert.deepEqual(
    fetch.mock.calls.map((call) => call.arguments[0]),
    ['/api/posts/post%2Fid', '/web/session', '/api/posts/post%2Fid'],
  );
  assert.deepEqual(fetch.mock.calls[0].arguments[1], fetch.mock.calls[2].arguments[1]);
  assert.equal(
    new Headers(fetch.mock.calls[2].arguments[1]?.headers).get(
      'X-Boutlet-Comment-Viewer',
    ),
    'anonymous',
  );
});

test('detail projection preserves public context, quote target and continuation counts through SSR and API', () => {
  for (const role of ['bout', 'mission', 'signal'] as const) {
    const post = createPostCardFixture(role, 'ARTICLE');
    const response = { post };
    for (const transport of [response, serializeListValue(response)]) {
      const result = toPostDetailPage(transport, post.id);
      assert.deepEqual(
        serializeListValue(result.items[0].boutContext),
        serializeListValue(post.boutContext),
      );
      assert.equal(result.items[0].boutContext?.role, role.toUpperCase());
      if (role === 'signal')
        assert.equal(result.items[0].boutContext?.quote?.kind, 'MISSION');
      else
        assert.equal(
          result.items[0].boutContext?.connectedPostCount,
          post.boutContext?.connectedPostCount,
        );
    }
  }
});
