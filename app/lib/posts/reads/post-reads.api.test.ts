import assert from 'node:assert/strict';
import { it } from 'node:test';

import { PostReadRequestError, sendPostRead } from './post-reads.api';

const input = { postId: 'post', source: 'COMMENTS_EXPAND' as const, visibleMs: 2000 };
it('sends the expected viewer and qualified source without trusting a client userId in the body', async (t) => {
  let received: RequestInit | undefined;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, '/api/posts/post/read');
    received = init;
    return Response.json({ postId: 'post', status: 'duplicate', readCount: 3 });
  });
  assert.equal(
    (await sendPostRead('viewer', input, new AbortController().signal)).readCount,
    3,
  );
  assert.equal(new Headers(received?.headers).get('X-Boutlet-Read-Viewer'), 'viewer');
  assert.deepEqual(JSON.parse(received?.body as string), {
    source: 'COMMENTS_EXPAND',
    visibleMs: 2000,
  });
  assert.equal(received?.credentials, 'include');
  assert.equal(received?.keepalive, true);
});
it('rejects mismatched counts and identifies stale-session responses', async (t) => {
  let response = Response.json({ postId: 'other', status: 'counted', readCount: 1 });
  t.mock.method(globalThis, 'fetch', async () => response);
  await assert.rejects(
    sendPostRead('viewer', input, new AbortController().signal),
    TypeError,
  );
  response = Response.json({ code: 'READ_VIEWER_CHANGED' }, { status: 409 });
  await assert.rejects(
    sendPostRead('viewer', input, new AbortController().signal),
    (error: any) => error instanceof PostReadRequestError && error.status === 409,
  );
});
