import assert from 'node:assert/strict';
import { it } from 'node:test';

import { loadModule } from '../../../tests/helpers/load-module';

class ScopeError extends Error {}
const scope = { viewerId: 'viewer', language: 'ko' };
const api = loadModule<typeof import('./market-request')>(
  new URL('./market-request.ts', import.meta.url),
  {
    '~/lib/i18n/request-language': { UI_LANGUAGE_HEADER: 'x-ui-language' },
    '~/lib/posts/home-posts.api': { ListScopeChangedError: ScopeError },
    '~/lib/posts/home-posts.types': {
      isSameHomePostsScope: (left: unknown, right: unknown) =>
        JSON.stringify(left) === JSON.stringify(right),
    },
  },
);

it('preserves snapshot expiration as a typed status and server code', async (context) => {
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: 'MARKET_MIXED_CURSOR_EXPIRED' }, { status: 409 }),
  );
  await assert.rejects(
    api.requestMarketResource(
      '/stories',
      new URLSearchParams(),
      new AbortController().signal,
      scope,
    ),
    (error) => {
      assert.ok(error instanceof api.MarketResourceError);
      assert.equal(error.status, 409);
      assert.equal(error.code, 'MARKET_MIXED_CURSOR_EXPIRED');
      return true;
    },
  );
});

it('keeps a typed status when an unavailable resource has no JSON body', async (context) => {
  context.mock.method(
    globalThis,
    'fetch',
    async () => new Response('Unavailable', { status: 503 }),
  );
  await assert.rejects(
    api.requestMarketResource(
      '/stories',
      new URLSearchParams(),
      new AbortController().signal,
    ),
    (error) => {
      assert.ok(error instanceof api.MarketResourceError);
      assert.equal(error.status, 503);
      assert.equal(error.code, undefined);
      return true;
    },
  );
});

it('rejects a successful response for another viewer', async (context) => {
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ scope: { ...scope, viewerId: 'other' } }),
  );
  await assert.rejects(
    api.requestMarketResource(
      '/stories',
      new URLSearchParams(),
      new AbortController().signal,
      scope,
    ),
    ScopeError,
  );
});
