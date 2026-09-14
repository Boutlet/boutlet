/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { BookmarkSessionChangedError, requestPostBookmark } from './post-bookmarks.api';

it('uses the existing Fastify POST/DELETE bookmark contract with cookie and viewer guard', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, options?: RequestInit) =>
      Response.json({ bookmarked: options?.method === 'POST' }),
  );
  for (const bookmarked of [true, false]) {
    await requestPostBookmark(
      'post/id',
      'viewer',
      bookmarked,
      new AbortController().signal,
    );
  }
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: args }) => [args[0], args[1]?.method]),
    [
      ['/api/posts/post%2Fid/bookmark', 'POST'],
      ['/api/posts/post%2Fid/bookmark', 'DELETE'],
    ],
  );
  for (const { arguments: args } of fetch.mock.calls) {
    assert.equal(args[1]?.credentials, 'include');
    assert.equal(args[1]?.cache, 'no-store');
    assert.equal(
      new Headers(args[1]?.headers).get('X-Boutlet-Bookmark-Viewer'),
      'viewer',
    );
    assert.equal(args[1]?.body, undefined);
  }
});

it('rejects malformed or contradictory success bodies instead of committing a false success', async (t) => {
  let body: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(body));
  for (body of [{}, null, { bookmarked: 'true' }, { bookmarked: false }]) {
    await assert.rejects(
      requestPostBookmark('post', 'viewer', true, new AbortController().signal),
      TypeError,
    );
  }
});

it('does not send anonymous or already-aborted requests', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ bookmarked: true }),
  );
  await assert.rejects(
    requestPostBookmark('post', null, true, new AbortController().signal),
  );
  await assert.rejects(requestPostBookmark('post', 'viewer', true, AbortSignal.abort()));
  assert.equal(fetch.mock.callCount(), 0);
});

it('turns an expired authentication response into an actionable session error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 401 }));
  await assert.rejects(
    requestPostBookmark('post', 'viewer', true, new AbortController().signal),
    BookmarkSessionChangedError,
  );
});
