/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parsePostReactionsResponse,
  ReactionSessionChangedError,
  requestPostReactions,
} from './post-reactions.api';

const response = {
  postId: 'post',
  viewerId: 'viewer',
  summary: { total: 1, byKind: { LIKE: 1 }, myKinds: ['LIKE'] },
};

describe('post reaction REST contract', () => {
  it('accepts a matching viewer, post and internally consistent summary', () => {
    assert.equal(parsePostReactionsResponse(response, 'post', 'viewer'), response);
  });
  it('rejects wrong posts, unknown kinds, invalid counts and inconsistent totals', () => {
    for (const value of [
      { ...response, postId: 'other' },
      { ...response, summary: { total: 1, byKind: { UNKNOWN: 1 }, myKinds: [] } },
      { ...response, summary: { total: 1, byKind: { LIKE: -1 }, myKinds: [] } },
      { ...response, summary: { total: 2, byKind: { LIKE: 1 }, myKinds: [] } },
      { ...response, summary: { total: 1, byKind: { LIKE: 1 }, myKinds: ['LOVE'] } },
      { ...response, added: 1 },
    ])
      assert.throws(() => parsePostReactionsResponse(value, 'post', 'viewer'), TypeError);
  });
  it('rejects a different authenticated viewer or anonymous response with selections', () => {
    assert.throws(
      () => parsePostReactionsResponse(response, 'post', 'other'),
      ReactionSessionChangedError,
    );
    assert.throws(
      () => parsePostReactionsResponse({ ...response, viewerId: null }, 'post', null),
      TypeError,
    );
  });
  it('uses same-origin GET/POST/DELETE with included cookies and no-store', async (t) => {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => Response.json(response),
    );
    for (const selected of [undefined, true, false]) {
      await requestPostReactions(
        'post',
        'viewer',
        new AbortController().signal,
        selected === undefined ? undefined : { kind: 'LIKE', selected },
      );
    }
    assert.deepEqual(
      fetch.mock.calls.map(({ arguments: args }) => [args[0], args[1]?.method]),
      [
        ['/api/posts/post/reactions', 'GET'],
        ['/api/posts/post/reactions?kind=LIKE', 'POST'],
        ['/api/posts/post/reactions?kind=LIKE', 'DELETE'],
      ],
    );
    for (const call of fetch.mock.calls) {
      assert.equal(call.arguments[1]?.credentials, 'include');
      assert.equal(call.arguments[1]?.cache, 'no-store');
      assert.equal(
        new Headers(call.arguments[1]?.headers).get('X-Boutlet-Reaction-Viewer'),
        'viewer',
      );
    }
  });
  it('treats a server-side viewer conflict as an account change', async (t) => {
    t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) =>
        Response.json(
          { code: 'REACTION_VIEWER_CHANGED', viewerId: 'other' },
          { status: 409 },
        ),
    );
    await assert.rejects(
      requestPostReactions('post', 'viewer', new AbortController().signal, {
        kind: 'LIKE',
        selected: true,
      }),
      ReactionSessionChangedError,
    );
  });
  it('does not send anonymous mutations or already-aborted requests', async (t) => {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => Response.json(response),
    );
    await assert.rejects(
      requestPostReactions('post', null, new AbortController().signal, {
        kind: 'LIKE',
        selected: true,
      }),
    );
    await assert.rejects(requestPostReactions('post', 'viewer', AbortSignal.abort()));
    assert.equal(fetch.mock.callCount(), 0);
  });
});
