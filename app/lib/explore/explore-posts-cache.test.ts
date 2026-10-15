import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resetListSession, setListSession } from '~/lib/lists/list-session';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { toHomePostsPage } from '~/lib/posts/home-posts.dto';
import { createHomePostsActions } from '~/lib/posts/home-posts-cache';
import { createQueryClient } from '~/lib/query-client';

import type { ExplorePostsRequest } from './explore.types';
import {
  explorePostsFilters,
  explorePostsKey,
  explorePostsOptions,
} from './explore-posts-cache';

const scope = { viewerId: 'viewer-a', language: 'ko' };
const request: ExplorePostsRequest = { category: 'all', section: 'participation' };
const page = (id: string, cursor: string | null = null) =>
  toHomePostsPage({ items: [{ id }], cursor });

describe('Explore cache and pagination', () => {
  it('keeps role, topic, viewer and language caches separate with the shared posts prefix', () => {
    const keys = [
      explorePostsKey(scope, request),
      explorePostsKey(scope, { ...request, section: 'issues' }),
      explorePostsKey(scope, { ...request, category: 'ai' }),
      explorePostsKey({ ...scope, viewerId: 'viewer-b' }, request),
      explorePostsKey({ ...scope, language: 'ja' }, request),
    ];
    assert.equal(new Set(keys.map((key) => JSON.stringify(key))).size, keys.length);
    assert.deepEqual(keys[0].slice(0, 3), ['lists', 'posts', scope]);
    assert.equal(explorePostsFilters(request).pageSize, 20);
  });

  it('paginates through the dedicated resource without falling back to generic posts', async (t) => {
    const client = createQueryClient();
    t.after(() => client.clear());
    const requests: URL[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(String(input), 'https://boutlet.test');
      requests.push(url);
      const cursor = url.searchParams.get('cursor');
      return Response.json({
        scope,
        request,
        page: page(cursor ? 'second' : 'first', cursor ? null : 'next'),
      });
    });
    const data = await client.fetchInfiniteQuery({
      ...explorePostsOptions(client, scope, request),
      pages: 2,
    });
    assert.deepEqual(
      data.pages.map((value) => value.items[0].id),
      ['first', 'second'],
    );
    assert.deepEqual(data.pageParams, [null, 'next']);
    assert.deepEqual(
      requests.map((url) => url.pathname),
      ['/resources/explore-posts', '/resources/explore-posts'],
    );
    assert.deepEqual(
      requests.map((url) => url.searchParams.get('cursor')),
      [null, 'next'],
    );
  });

  it('shares deletion reconciliation across Explore roles/topics but not another viewer', async (t) => {
    const client = createQueryClient();
    t.after(() => client.clear());
    const keys = [
      explorePostsKey(scope, request),
      explorePostsKey(scope, { ...request, category: 'crypto', section: 'issues' }),
    ];
    const otherKey = explorePostsKey({ ...scope, viewerId: 'viewer-b' }, request);
    for (const key of [...keys, otherKey])
      client.setQueryData(key, { pages: [page('deleted')], pageParams: [null] });
    await createHomePostsActions(client, scope).remove('deleted');
    for (const key of keys)
      assert.equal(
        client.getQueryData<{ pages: ReturnType<typeof page>[] }>(key)!.pages[0].items
          .length,
        0,
      );
    assert.equal(
      client.getQueryData<{ pages: ReturnType<typeof page>[] }>(otherKey)!.pages[0].items
        .length,
      1,
    );
  });

  it('rejects a late response after the viewer session is reset', async (t) => {
    const client = createQueryClient();
    setListSession(client, scope);
    t.after(() => client.clear());
    let resolve!: (response: Response) => void;
    const response = new Promise<Response>((yes) => {
      resolve = yes;
    });
    t.mock.method(globalThis, 'fetch', () => response);
    const options = explorePostsOptions(client, scope, request);
    if (typeof options.queryFn !== 'function') assert.fail('Expected a query function');
    const pending = Promise.resolve(
      options.queryFn({
        client,
        queryKey: options.queryKey,
        pageParam: 'next',
        direction: 'forward',
        signal: new AbortController().signal,
        meta: undefined,
      }),
    );
    resetListSession(client, false);
    resolve(Response.json({ scope, request, page: page('late') }));
    await assert.rejects(pending, ListScopeChangedError);
  });
});
