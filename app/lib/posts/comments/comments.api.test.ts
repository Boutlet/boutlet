/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  CommentSessionChangedError,
  createPostComment,
  deletePostComment,
  fetchCommentsPage,
  flagPostComment,
  normalizeCommentInput,
  parseCommentsPage,
} from './comments.api';

const row = (changes: Record<string, unknown> = {}) => ({
  id: 'comment',
  postId: 'post',
  parentCommentId: null,
  authorId: 'viewer',
  author: {
    id: 'viewer',
    displayName: '유저',
    handle: 'user',
    email: 'private@example.test',
  },
  content: 'hello',
  status: 'ACTIVE',
  createdAt: '2026-09-14T00:00:00Z',
  updatedAt: '2026-09-14T00:00:00Z',
  reactions: [],
  ...changes,
});
it('uses explicit matching ascending order and server cursor for root 40/reply 5 pages', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ items: [], cursor: null }),
  );
  await fetchCommentsPage('post/id', 'viewer', new AbortController().signal);
  await fetchCommentsPage('post/id', 'viewer', new AbortController().signal, {
    parentCommentId: 'parent/id',
    cursor: 'opaque+cursor=',
  });
  const calls = fetch.mock.calls.map(
    (call) => call.arguments as unknown as [string, RequestInit],
  );
  assert.equal(calls[0][0], '/api/posts/post%2Fid/comments?orderBy=asc&limit=40');
  assert.equal(
    calls[1][0],
    '/api/posts/post%2Fid/comments/parent%2Fid/replies?orderBy=asc&limit=5&cursor=opaque%2Bcursor%3D',
  );
  assert.equal(
    new Headers(calls[0][1].headers).get('X-Boutlet-Comment-Viewer'),
    'viewer',
  );
  assert.equal(calls[0][1].credentials, 'include');
  assert.equal(calls[0][1].cache, 'no-store');
});
it('sends the unchanged JSON create body with a stable idempotency header', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(row()));
  for (let index = 0; index < 2; index++)
    await createPostComment(
      'post',
      'viewer',
      { content: ' hello\r\n\r\n\r\nworld ' },
      'stable-key',
      new AbortController().signal,
    );
  for (const call of fetch.mock.calls) {
    const [, options] = call.arguments as unknown as [string, RequestInit];
    assert.equal(options.method, 'POST');
    assert.equal(new Headers(options.headers).get('Idempotency-Key'), 'stable-key');
    assert.deepEqual(JSON.parse(String(options.body)), { content: 'hello\n\nworld' });
  }
});
it('validates thread identity, cursor progression and response shape', async (t) => {
  let response: unknown = { items: [row({ parentCommentId: 'wrong' })], cursor: null };
  t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  await assert.rejects(
    fetchCommentsPage('post', 'viewer', new AbortController().signal),
    TypeError,
  );
  response = { items: [], cursor: 'same' };
  await assert.rejects(
    fetchCommentsPage('post', 'viewer', new AbortController().signal, { cursor: 'same' }),
    TypeError,
  );
  assert.throws(
    () => parseCommentsPage({ items: [row({ postId: 'other' })], cursor: null }, 'post'),
    TypeError,
  );
  assert.throws(() => parseCommentsPage({ items: [], cursor: {} }, 'post'), TypeError);
});
it('normalizes structural authors without leaking email and deduplicates legacy reaction rows', () => {
  const result = parseCommentsPage(
    {
      items: [
        row({
          reactions: [
            { userId: 'viewer', kind: 'LIKE' },
            { userId: 'viewer', kind: 'LIKE' },
          ],
        }),
      ],
      cursor: null,
    },
    'post',
  );
  assert.equal('email' in result.items[0].author!, false);
  assert.equal(result.items[0].reactionCount, 1);
  assert.equal(result.items[0].replies.length, 0);
});
it('rejects unauthenticated, empty, oversize and already-aborted creates without sending', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(row()));
  await assert.rejects(
    createPostComment(
      'post',
      null,
      { content: 'hello' },
      'stable-key',
      new AbortController().signal,
    ),
  );
  await assert.rejects(
    createPostComment(
      'post',
      'viewer',
      { content: '   ' },
      'stable-key',
      new AbortController().signal,
    ),
  );
  await assert.rejects(
    createPostComment(
      'post',
      'viewer',
      { content: 'x'.repeat(401) },
      'stable-key',
      new AbortController().signal,
    ),
  );
  await assert.rejects(
    createPostComment(
      'post',
      'viewer',
      { content: 'hello' },
      'stable-key',
      AbortSignal.abort(),
    ),
  );
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(Array.from(normalizeCommentInput('💡'.repeat(400))).length, 400);
});
it('distinguishes viewer conflicts from other failures and rejects inconsistent deletion totals', async (t) => {
  let response = Response.json({ code: 'COMMENT_VIEWER_CHANGED' }, { status: 409 });
  t.mock.method(globalThis, 'fetch', async () => response);
  await assert.rejects(
    fetchCommentsPage('post', 'viewer', new AbortController().signal),
    CommentSessionChangedError,
  );
  response = Response.json({
    commentId: 'comment',
    deletedCommentIds: ['comment'],
    deletedCount: 2,
  });
  await assert.rejects(
    deletePostComment('post', 'viewer', 'comment', new AbortController().signal),
    TypeError,
  );
});

it('keeps additive authoritative post and parent counts from a create response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      row({ parentCommentId: 'root', parentReplyCount: 7, postCommentCount: 8 }),
    ),
  );
  const result = await createPostComment(
    'post',
    'viewer',
    { content: 'reply', parentCommentId: 'root' },
    'stable-key',
    new AbortController().signal,
  );
  assert.equal(result.postCommentCount, 8);
  assert.equal(result.parentReplyCount, 7);
});

it('sends comment and reply reports with the optional reason and authenticated viewer', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ commentId: 'comment/id', flagId: 'flag' }),
  );
  for (const reason of ['스팸 및 광고', undefined]) {
    await flagPostComment(
      'post/id',
      'viewer',
      'comment/id',
      reason,
      new AbortController().signal,
    );
    const [url, options] = fetch.mock.calls.at(-1)!.arguments as unknown as [
      string,
      RequestInit,
    ];
    assert.equal(url, '/api/posts/post%2Fid/comments/comment%2Fid/flags');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'include');
    assert.equal(new Headers(options.headers).get('X-Boutlet-Comment-Viewer'), 'viewer');
    assert.deepEqual(JSON.parse(String(options.body)), reason ? { reason } : {});
  }
});
it('accepts a 200 character report reason and rejects an oversized reason before sending', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ commentId: 'comment', flagId: 'flag' }),
  );
  await flagPostComment(
    'post',
    'viewer',
    'comment',
    '가'.repeat(200),
    new AbortController().signal,
  );
  assert.equal(fetch.mock.callCount(), 1);
  await assert.rejects(
    flagPostComment(
      'post',
      'viewer',
      'comment',
      '가'.repeat(201),
      new AbortController().signal,
    ),
    /200자/,
  );
  assert.equal(fetch.mock.callCount(), 1);
});
