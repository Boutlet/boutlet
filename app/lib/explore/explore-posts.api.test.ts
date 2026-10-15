import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { toHomePostsPage } from '~/lib/posts/home-posts.dto';

import type { ExplorePostsRequest } from './explore.types';
import { fetchExplorePostsPage, readExplorePostsPage } from './explore-posts.api';

const scope = { viewerId: 'viewer-a', language: 'ko' };
const request: ExplorePostsRequest = { category: 'crypto', section: 'participation' };
const page = toHomePostsPage({ items: [{ id: 'first' }], cursor: 'next-cursor' }, 123);
const payload = { scope, request, page };

describe('Explore scoped resource', () => {
  it('sends the topic, section, opaque cursor and current viewer/language', async (t) => {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => Response.json(payload),
    );
    const result = await fetchExplorePostsPage(
      scope,
      request,
      'opaque+/=cursor',
      new AbortController().signal,
    );
    assert.deepEqual(result, page);
    const [url, init] = fetch.mock.calls[0].arguments;
    const parsed = new URL(String(url), 'https://boutlet.test');
    assert.equal(parsed.pathname, '/resources/explore-posts');
    assert.deepEqual(Object.fromEntries(parsed.searchParams), {
      category: 'crypto',
      section: 'participation',
      cursor: 'opaque+/=cursor',
    });
    assert.equal(init?.cache, 'no-store');
    assert.equal(init?.credentials, 'include');
    assert.equal(
      new Headers(init?.headers).get('X-Boutlet-List-Scope'),
      JSON.stringify(scope),
    );
    assert.equal(new Headers(init?.headers).get('X-Boutlet-Language'), 'ko');
  });

  it('rejects viewer/language/topic/section mismatches before caching', () => {
    for (const changedScope of [
      { ...scope, viewerId: 'viewer-b' },
      { ...scope, language: 'en' },
    ])
      assert.throws(
        () => readExplorePostsPage({ ...payload, scope: changedScope }, scope, request),
        ListScopeChangedError,
      );
    for (const changedRequest of [
      { ...request, category: 'all' },
      { ...request, section: 'issues' },
    ])
      assert.throws(
        () =>
          readExplorePostsPage({ ...payload, request: changedRequest }, scope, request),
        TypeError,
      );
  });

  it('rejects malformed pages and preserves a successful empty page', () => {
    for (const value of [
      null,
      {},
      { ...payload, page: null },
      { ...payload, page: { ...page, resources: [] } },
      { ...payload, page: { ...page, items: [{ id: 1 }] } },
      { ...payload, page: { ...page, fetchedAt: NaN } },
      { ...payload, page: { ...page, nextCursor: {} } },
    ])
      assert.throws(() => readExplorePostsPage(value, scope, request), TypeError);
    assert.equal(
      readExplorePostsPage({ ...payload, page: { ...page, items: [] } }, scope, request)
        .items.length,
      0,
    );
  });

  it('keeps failures retryable instead of turning them into empty lists', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: 'temporarily unavailable' }, { status: 503 }),
    );
    await assert.rejects(
      fetchExplorePostsPage(scope, request, null, new AbortController().signal),
      /503/,
    );
    assert.equal(fetch.mock.callCount(), 1);
    fetch.mock.mockImplementation(async () =>
      Response.json({ code: 'LIST_SCOPE_CHANGED' }, { status: 409 }),
    );
    await assert.rejects(
      fetchExplorePostsPage(scope, request, null, new AbortController().signal),
      ListScopeChangedError,
    );
  });

  it('does not start cancelled requests and propagates an in-flight abort', async (t) => {
    const controller = new AbortController();
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), {
            once: true,
          });
        }),
    );
    const pending = fetchExplorePostsPage(scope, request, null, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    await assert.rejects(fetchExplorePostsPage(scope, request, null, controller.signal), {
      name: 'AbortError',
    });
    assert.equal(fetch.mock.callCount(), 1);
  });
});
