/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  blockPostAuthor,
  deletePost,
  PostActionError,
  reportPost,
} from './post-actions.api';

it('uses cookie-authenticated Fastify contracts and trims optional report reasons', async (t) => {
  const responses = [
    { postId: 'post/id', status: 'DELETED' },
    { postId: 'post/id', flagId: 'flag', status: 'OPEN' },
    { postId: 'post/id', flagId: 'flag', status: 'OPEN' },
    { userId: 'user/id', blocked: true },
  ];
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _init?: RequestInit) => Response.json(responses.shift()),
  );
  await deletePost('post/id');
  await reportPost('post/id', '  reason  ');
  await reportPost('post/id', '  ');
  await blockPostAuthor('user/id');
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: args }) => [args[0], args[1]?.method]),
    [
      ['/api/posts/post%2Fid', 'DELETE'],
      ['/api/posts/post%2Fid/flags', 'POST'],
      ['/api/posts/post%2Fid/flags', 'POST'],
      ['/api/users/user%2Fid/block', 'POST'],
    ],
  );
  const options = fetch.mock.calls.map(({ arguments: args }) => args[1]!);
  assert.deepEqual(
    options.map((init) => init.body),
    [undefined, '{"reason":"reason"}', '{}', undefined],
  );
  for (const init of options) {
    assert.equal(init.credentials, 'include');
    assert.equal(init.cache, 'no-store');
    assert.ok(init.signal instanceof AbortSignal);
  }
  assert.equal(new Headers(options[1].headers).get('Content-Type'), 'application/json');
});

it('rejects mismatched IDs, invalid status and non-object success bodies', async (t) => {
  let response: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  const cases: [() => Promise<unknown>, unknown[]][] = [
    [
      () => deletePost('post'),
      [
        null,
        [],
        {},
        { postId: 'other', status: 'DELETED' },
        { postId: 'post', status: 'PUBLISHED' },
      ],
    ],
    [
      () => reportPost('post', ''),
      [
        {},
        { postId: 'other', flagId: 'flag', status: 'OPEN' },
        { postId: 'post', flagId: '', status: 'OPEN' },
        { postId: 'post', flagId: 'flag', status: 'REJECTED' },
      ],
    ],
    [
      () => blockPostAuthor('author'),
      [
        {},
        { userId: 'other', blocked: true },
        { userId: 'author', blocked: false },
        { userId: 'author', blocked: 'true' },
      ],
    ],
  ];
  for (const [request, bodies] of cases) {
    for (response of bodies) await assert.rejects(request(), TypeError);
  }
});

it('rejects invalid input and pre-aborted requests without sending a mutation', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(deletePost(''));
  await assert.rejects(blockPostAuthor(' '));
  await assert.rejects(reportPost('post', 'x'.repeat(201)), /200자/);
  for (const request of [
    () => deletePost('post', AbortSignal.abort()),
    () => reportPost('post', '', AbortSignal.abort()),
    () => blockPostAuthor('author', AbortSignal.abort()),
  ])
    await assert.rejects(request(), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 0);
});

it('preserves server failure details and supplies useful authentication/network errors', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: 'You already flagged this post' } },
      { status: 403 },
    ),
  );
  await assert.rejects(
    reportPost('post', ''),
    (error: unknown) =>
      error instanceof PostActionError &&
      error.status === 403 &&
      error.message === 'You already flagged this post',
  );
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 401 }));
  await assert.rejects(deletePost('post'), /로그인/);
  fetch.mock.mockImplementation(async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(blockPostAuthor('author'), /차단하지 못했어요/);
});

it('ignores a success response arriving after the caller aborted', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json({ postId: 'post', status: 'DELETED' });
  });
  await assert.rejects(deletePost('post', controller.signal), { name: 'AbortError' });
});
