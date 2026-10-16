/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { SignedFile } from '~/lib/api/posts/types/post.types';
import { loadCachedList } from '~/lib/lists/cached-list-loader';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { createQueryClient } from '~/lib/query-client';

import { fetchHomePostsPage, ListScopeChangedError } from './home-posts.api';
import {
  getHomeFeedSort,
  homePostsFilter,
  homePostsKey,
  type HomePostsPage,
  type HomePostsScope,
} from './home-posts.types';
import { homePostsOptions, refreshCachedPostFiles } from './home-posts-cache';

type Data = InfiniteListData<SafePost, HomePostsPage['resources']>;
const scope: HomePostsScope = { viewerId: 'viewer-a', language: 'ko' };
const key = homePostsKey(scope);
const file = (id: string, signature: string): SignedFile => ({
  id,
  mimeType: 'image/png',
  publicUrl: null,
  renderCache: {
    original: { url: `https://media.example/${id}?signature=${signature}` },
  },
});
function page(postId: string, nextCursor: string | null = null): HomePostsPage {
  return {
    // This cache-only fixture intentionally omits post fields the cache never reads.
    items: [{ id: postId, title: postId } as SafePost],
    nextCursor,
    resources: {
      filesById: {
        image: file('image', 'expired'),
        unchanged: file('unchanged', 'valid'),
      },
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
    fetchedAt: 123,
  };
}
function restPage(value: HomePostsPage, responseScope: HomePostsScope = scope) {
  return {
    items: value.items,
    cursor: value.nextCursor,
    ...value.resources,
    meta: { scope: responseScope, fetchedAt: value.fetchedAt },
  };
}
function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
function setup(t: TestContext) {
  const client = createQueryClient();
  setListSession(client, scope);
  t.after(() => client.clear());
  const original: Data = {
    pages: [page('first', 'next'), page('second')],
    pageParams: [null, 'next'],
  };
  client.setQueryData(key, original);
  return { client, read: () => client.getQueryData<Data>(key)! };
}

describe('home post requests and signed file cache', () => {
  it('shares concurrent refreshes and changes resources across matching pages only', async (t) => {
    const { client, read } = setup(t);
    const otherFilter = ['lists', 'posts', scope, { orderBy: 'popular' }];
    const otherScope = homePostsKey({ ...scope, viewerId: 'viewer-b' });
    client.setQueryData(otherFilter, { pages: [page('popular')], pageParams: [null] });
    client.setQueryData(otherScope, { pages: [page('private')], pageParams: [null] });
    const otherBefore = client.getQueryData(otherScope);
    const before = read();
    const response = deferred<Response>();
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => response.promise,
    );
    const first = refreshCachedPostFiles(client, scope, 'first');
    const concurrent = refreshCachedPostFiles(client, scope, 'first');
    assert.equal(fetch.mock.callCount(), 1);
    const renewed = file('image', 'renewed');
    response.resolve(
      Response.json({ meta: { scope, fetchedAt: 123 }, filesById: { image: renewed } }),
    );
    await Promise.all([first, concurrent]);
    const after = read();
    assert.equal(after.pageParams, before.pageParams);
    assert.equal(after.pages.length, before.pages.length);
    for (let index = 0; index < after.pages.length; index++) {
      assert.equal(after.pages[index].items, before.pages[index].items);
      assert.equal(after.pages[index].items[0], before.pages[index].items[0]);
      assert.equal(after.pages[index].nextCursor, before.pages[index].nextCursor);
      assert.equal(after.pages[index].fetchedAt, before.pages[index].fetchedAt);
      assert.deepEqual(after.pages[index].resources.filesById.image, renewed);
      assert.equal(
        after.pages[index].resources.filesById.unchanged,
        before.pages[index].resources.filesById.unchanged,
      );
      assert.equal(
        after.pages[index].resources.codeHtmlsByPostId,
        before.pages[index].resources.codeHtmlsByPostId,
      );
    }
    assert.deepEqual(
      client.getQueryData<Data>(otherFilter)!.pages[0].resources.filesById.image,
      renewed,
    );
    assert.equal(client.getQueryData(otherScope), otherBefore);
    await refreshCachedPostFiles(client, scope, 'first');
    assert.equal(
      fetch.mock.callCount(),
      1,
      'a fresh signature can be reused for 30 seconds',
    );
  });

  it('replaces a pending image with its blocked placeholder without retaining cached URLs', async (t) => {
    const { client, read } = setup(t);
    const pending = {
      ...file('image', 'already-issued'),
      nsfwStatus: 'PENDING' as const,
    };
    client.setQueryData<Data>(key, (data) => ({
      ...data!,
      pages: data!.pages.map((page) => ({
        ...page,
        resources: {
          ...page.resources,
          filesById: { ...page.resources.filesById, image: pending },
        },
      })),
    }));
    const blocked: SignedFile = {
      id: 'image',
      mimeType: 'image/png',
      nsfwStatus: 'BLOCKED',
      blockedReason: 'NSFW',
      publicUrl: null,
      renderCache: {
        nsfwStatus: 'BLOCKED',
        blockedReason: 'NSFW',
        original: { url: null, key: null, blurhash: 'retained-preview' },
      },
    };
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ meta: { scope, fetchedAt: 123 }, filesById: { image: blocked } }),
    );
    await refreshCachedPostFiles(client, scope, 'first');
    for (const page of read().pages) {
      assert.deepEqual(page.resources.filesById.image, blocked);
      assert.doesNotMatch(
        JSON.stringify(page.resources.filesById.image),
        /already-issued/,
      );
    }
  });

  it('does not recreate a removed list when a file refresh finishes', async (t) => {
    const { client } = setup(t);
    const response = deferred<Response>();
    t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => response.promise,
    );
    const refreshing = refreshCachedPostFiles(client, scope, 'first');
    client.removeQueries({ queryKey: key, exact: true });
    response.resolve(
      Response.json({
        meta: { scope, fetchedAt: 123 },
        filesById: { image: file('image', 'late') },
      }),
    );
    await refreshing;
    assert.equal(client.getQueryData(key), undefined);
  });

  it('ignores a file response after a session reset, including a newly seeded same-key list', async (t) => {
    const { client, read } = setup(t);
    const response = deferred<Response>();
    t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => response.promise,
    );
    const refreshing = refreshCachedPostFiles(client, scope, 'first');
    const settled = refreshing.catch(() => undefined);
    const removedFilesQuery = client.getQueryCache().find({
      queryKey: ['lists', 'post-files', scope, 'first'],
      exact: true,
    });
    // A late completion may schedule GC on the already removed Query instance.
    t.after(() => removedFilesQuery?.destroy());
    resetListSession(client, false);
    setListSession(client, scope);
    client.setQueryData<Data>(key, { pages: [page('new-session')], pageParams: [null] });
    const fresh = read();
    response.resolve(
      Response.json({
        meta: { scope, fetchedAt: 123 },
        filesById: { image: file('image', 'old-session') },
      }),
    );
    await settled;
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(read(), fresh);
    assert.equal(read().pages[0].items[0].id, 'new-session');
    assert.deepEqual(read().pages[0].resources.filesById.image, file('image', 'expired'));
  });

  it('rejects HTTP 409 and successful responses belonging to another scope', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ code: 'LIST_SCOPE_CHANGED', scope }, { status: 409 }),
    );
    const signal = new AbortController().signal;
    await assert.rejects(fetchHomePostsPage(scope, null, signal), ListScopeChangedError);
    fetch.mock.mockImplementation(async () =>
      Response.json(restPage(page('private'), { ...scope, viewerId: 'another-viewer' })),
    );
    await assert.rejects(fetchHomePostsPage(scope, null, signal), ListScopeChangedError);
  });

  it('passes cursor and credentials while rejecting a page resolved after generation reset', async (t) => {
    const { client } = setup(t);
    const response = deferred<Response>();
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async (..._args: Parameters<typeof globalThis.fetch>) => response.promise,
    );
    const options = homePostsOptions(client, scope);
    assert.equal(typeof options.queryFn, 'function');
    if (typeof options.queryFn !== 'function') assert.fail('missing query function');
    const request = Promise.resolve(
      options.queryFn({
        client,
        queryKey: options.queryKey,
        pageParam: 'cursor with spaces',
        direction: 'forward',
        signal: new AbortController().signal,
        meta: undefined,
      }),
    );
    const [url, init] = fetch.mock.calls[0].arguments;
    assert.equal(
      new URL(String(url), 'https://boutlet.example').searchParams.get('cursor'),
      'cursor with spaces',
    );
    const urlParts = new URL(String(url), 'https://boutlet.example');
    assert.equal(urlParts.pathname, '/api/posts/discovery');
    assert.equal(urlParts.searchParams.get('limit'), '20');
    assert.equal(urlParts.searchParams.get('sort'), 'recommended');
    assert.equal(urlParts.searchParams.get('surface'), 'home');
    assert.equal(init?.credentials, 'include');
    assert.equal(init?.cache, 'no-store');
    assert.equal(
      new Headers(init?.headers).get('X-Boutlet-List-Scope'),
      JSON.stringify(scope),
    );
    resetListSession(client, false);
    response.resolve(Response.json(restPage(page('late'))));
    await assert.rejects(request, ListScopeChangedError);
  });
});

describe('home feed sort selection', () => {
  it('normalizes three discovery sort options without changing legacy default filters', () => {
    for (const value of [null, '', 'recommended', 'unknown']) {
      const sort = getHomeFeedSort(value);
      assert.equal(sort, 'recommended');
      assert.deepEqual(homePostsFilter(sort), {
        limit: 20,
        excludeBlockedUsers: true,
        discovery: {
          surface: 'home',
          sort: 'recommended',
          type: 'all',
          topic: 'all',
          openOnly: false,
          rewardOnly: false,
        },
      });
    }
    assert.equal(getHomeFeedSort('latest'), 'latest');
    assert.equal(homePostsFilter('latest').discovery?.sort, 'latest');
    assert.equal(getHomeFeedSort('popular'), 'popular');
  });

  it('keeps initial loads, continuation cursors and cached return navigation separate for each sort', async (t) => {
    const client = createQueryClient();
    setListSession(client, scope);
    t.after(() => client.clear());
    const requests: URL[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(String(input), 'https://boutlet.example');
      requests.push(url);
      const order = url.searchParams.get('sort');
      const cursor = url.searchParams.get('cursor');
      return Response.json(
        restPage(
          page(`${order}-${cursor ? 'second' : 'first'}`, cursor ? null : `${order}+/=`),
        ),
      );
    });

    for (const sort of ['recommended', 'latest'] as const) {
      const filters = homePostsFilter(sort);
      const options = homePostsOptions(client, scope, filters);
      assert.deepEqual(options.queryKey, homePostsKey(scope, sort));
      assert.equal(client.getQueryData(options.queryKey), undefined);
      const result = await client.fetchInfiniteQuery({ ...options, pages: 2 });
      assert.deepEqual(result.pageParams, [null, `${filters.discovery?.sort}+/=`]);
      assert.deepEqual(
        result.pages.map((value) => value.items[0].id),
        [`${filters.discovery?.sort}-first`, `${filters.discovery?.sort}-second`],
      );
      assert.equal(result.pages[1].nextCursor, null);
    }
    assert.deepEqual(
      requests.map((url) => [
        url.pathname,
        url.searchParams.get('sort'),
        url.searchParams.get('cursor'),
      ]),
      [
        ['/api/posts/discovery', 'recommended', null],
        ['/api/posts/discovery', 'recommended', 'recommended+/='],
        ['/api/posts/discovery', 'latest', null],
        ['/api/posts/discovery', 'latest', 'latest+/='],
      ],
    );
    for (const url of requests) {
      assert.equal(url.searchParams.get('channelSlug'), null);
      assert.equal(url.searchParams.get('limit'), '20');
      assert.equal(url.searchParams.get('surface'), 'home');
    }
    for (const search of ['', '?sort=latest', '']) {
      const request = new Request(`https://boutlet.example/${search}`);
      const sort = getHomeFeedSort(new URL(request.url).searchParams.get('sort'));
      const result = await loadCachedList({
        client,
        request,
        queryKey: (currentScope) => homePostsKey(currentScope, sort),
        serverLoader: async () => {
          assert.fail('Return navigation must reuse the matching cached feed');
        },
      });
      assert.equal(result.page, undefined);
      assert.deepEqual(result.scope, scope);
      assert.equal(client.getQueryData<Data>(homePostsKey(scope, sort))?.pages.length, 2);
    }
    assert.equal(requests.length, 4);
  });
});
