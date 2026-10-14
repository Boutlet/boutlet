/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { InfiniteQueryObserver } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { createQueryClient } from '~/lib/query-client';

import { ListScopeChangedError } from './home-posts.api';
import { type HomePostsPage, type HomePostsScope } from './home-posts.types';
import { postListOptions } from './home-posts-cache';
import { PostConnectionsUnavailableError } from './post-connections';
import { type PostListFilters, postListKey } from './post-list';
import {
  activatePostListRefresh,
  isPostListStale,
  POST_FEED_FRESH_MS,
} from './post-list-refresh';

type Data = InfiniteListData<SafePost, HomePostsPage['resources']>;
const scope: HomePostsScope = { viewerId: 'viewer-a', language: 'ko' };
const filters: PostListFilters = {
  orderBy: 'desc',
  limit: 20,
  excludeBlockedUsers: true,
};
const now = 1_000_000;
const key = postListKey(scope, filters);

function page(
  id: string,
  fetchedAt = now,
  nextCursor: string | null = null,
): HomePostsPage {
  return {
    // Only cache identity matters in these fixtures; no renderer consumes the post.
    items: [{ id, title: id } as SafePost],
    fetchedAt,
    nextCursor,
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}

function data(...pages: HomePostsPage[]): Data {
  return {
    pages,
    pageParams: pages.map((_, index) =>
      index === 0 ? null : pages[index - 1].nextCursor,
    ),
  };
}

function response(value: HomePostsPage, actualScope = scope) {
  return Response.json({
    items: value.items,
    cursor: value.nextCursor,
    ...value.resources,
    meta: { scope: actualScope, fetchedAt: value.fetchedAt },
  });
}

function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

async function tick() {
  await new Promise<void>((resolve) => setImmediate(resolve));
}

async function flush() {
  for (let index = 0; index < 5; index++) await tick();
}

async function until(predicate: () => boolean) {
  for (let index = 0; index < 100; index++) {
    if (predicate()) return;
    await tick();
  }
  assert.fail('refresh did not settle as expected');
}

function setup(
  t: TestContext,
  cached: Data | undefined = data(page('cached', 1)),
  selectedFilters: PostListFilters = filters,
) {
  const client = createQueryClient();
  setListSession(client, scope);
  const selectedKey = postListKey(scope, selectedFilters);
  if (cached) client.setQueryData(selectedKey, cached);
  const observer = new InfiniteQueryObserver(client, {
    ...postListOptions(client, scope, selectedFilters),
    staleTime: Infinity,
    enabled: !!cached,
  });
  const unsubscribe = observer.subscribe(() => {});
  t.after(() => {
    unsubscribe();
    observer.destroy();
    client.clear();
  });
  return {
    client,
    observer,
    read: () => client.getQueryData<Data>(selectedKey),
    idle: () => client.getQueryState(selectedKey)?.fetchStatus === 'idle',
    activate: (options: Parameters<typeof activatePostListRefresh>[3] = {}) => {
      const cleanup = activatePostListRefresh(client, scope, selectedFilters, {
        now: () => now,
        ...options,
      });
      t.after(cleanup);
      return cleanup;
    },
  };
}

describe('post feed activation freshness', () => {
  it('uses a 60 second first-page deadline, including the exact boundary', () => {
    assert.equal(POST_FEED_FRESH_MS, 60_000);
    assert.equal(isPostListStale(undefined, now), false);
    assert.equal(isPostListStale(data(page('fresh', now - 59_999)), now), false);
    assert.equal(isPostListStale(data(page('stale', now - 60_000)), now), true);
    assert.equal(isPostListStale(data(page('older', 1)), now), true);
  });

  it('treats a cached empty result normally and invalid timestamps as stale', () => {
    const empty = { ...page('unused', now), items: [] };
    assert.equal(isPostListStale(data(empty), now), false);
    assert.equal(
      isPostListStale(data({ ...empty, fetchedAt: now - POST_FEED_FRESH_MS }), now),
      true,
    );
    for (const invalid of [undefined, Number.NaN, Infinity, -1]) {
      assert.equal(
        isPostListStale(data({ ...empty, fetchedAt: invalid as unknown as number }), now),
        true,
      );
    }
  });

  it('does not mistake new next-page or resource timestamps for a fresh first page', () => {
    const cached = data(page('old-head', 1, 'next'), page('fresh-tail', now));
    assert.equal(isPostListStale(cached, now), true);
    const signedFilesUpdated = {
      ...cached,
      pages: cached.pages.map((value) => ({
        ...value,
        resources: { ...value.resources, filesById: {} },
      })),
    };
    assert.equal(isPostListStale(signedFilesUpdated, now), true);
  });

  it('does not add a request for absent or fresh cache and leaves periodic polling off', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      assert.fail('unexpected refresh'),
    );
    const absent = setup(t, undefined);
    absent.client.removeQueries({ queryKey: key, exact: true });
    absent.activate();
    const fresh = setup(t, data(page('fresh', now - 59_999)));
    const before = fresh.read();
    fresh.activate();
    await flush();
    assert.equal(fetch.mock.callCount(), 0);
    assert.equal(fresh.read(), before);
  });

  it('refreshes a stale cache on activation without clearing currently visible items', async (t) => {
    const { activate, read, idle } = setup(t);
    const waiting = pending<Response>();
    const fetch = t.mock.method(globalThis, 'fetch', async () => waiting.promise);
    const before = read();
    activate();
    await until(() => fetch.mock.callCount() === 1);
    assert.equal(read(), before);
    waiting.resolve(response(page('updated')));
    await until(() => idle() && read()?.pages[0].items[0].id === 'updated');
    assert.equal(read()?.pages[0].fetchedAt, now);
  });

  it('rebuilds cached pages sequentially from the renewed head cursor', async (t) => {
    const { activate, read, idle } = setup(
      t,
      data(page('old-one', 1, 'old-cursor'), page('old-two', 2)),
    );
    const cursors: (string | null)[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const cursor = new URL(String(input), 'https://example.com').searchParams.get(
        'cursor',
      );
      cursors.push(cursor);
      return response(
        cursor === null ? page('new-one', now, 'new-cursor') : page('new-two'),
      );
    });
    activate();
    await until(() => idle() && read()?.pages[0].items[0].id === 'new-one');
    assert.deepEqual(cursors, [null, 'new-cursor']);
    assert.deepEqual(read()?.pageParams, [null, 'new-cursor']);
    assert.deepEqual(
      read()?.pages.map((value) => value.items[0].id),
      ['new-one', 'new-two'],
    );
  });

  it('retains every cached page and resource if a later refreshed page fails', async (t) => {
    const oldHead = page('old-head', 1, 'old-second');
    oldHead.resources.filesById = {
      avatar: {
        id: 'avatar',
        mimeType: 'image/png',
        publicUrl: 'https://media.example/old-avatar.png',
        renderCache: {
          original: { url: 'https://media.example/old-avatar.png' },
        },
      },
    };
    const { client, activate, read, idle } = setup(
      t,
      data(oldHead, page('old-second', 2, 'old-third'), page('old-third', 3)),
    );
    const before = read();
    const cursors: (string | null)[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const cursor = new URL(String(input), 'https://example.com').searchParams.get(
        'cursor',
      );
      cursors.push(cursor);
      if (cursor === 'renewed-third') {
        return Response.json({ error: 'third page failed' }, { status: 503 });
      }
      return response(
        cursor === null
          ? page('new-head', now, 'renewed-second')
          : page('new-second', now, 'renewed-third'),
      );
    });
    activate();
    await until(() => cursors.length === 3 && idle());
    assert.deepEqual(cursors, [null, 'renewed-second', 'renewed-third']);
    assert.equal(read(), before);
    assert.equal(read()?.pages.length, 3);
    assert.equal(read()?.pages[0].resources.filesById, oldHead.resources.filesById);
    assert.equal(client.getQueryState(key)?.status, 'error');
  });

  it('shortens the refreshed chain safely for terminal and repeated cursors', async (t) => {
    for (const nextCursor of [null, 'repeated']) {
      const { activate, read, idle } = setup(
        t,
        data(
          page('old-one', 1, 'old-two'),
          page('old-two', 2, 'old-three'),
          page('old-three', 3),
        ),
      );
      const cursors: (string | null)[] = [];
      t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
        const cursor = new URL(String(input), 'https://example.com').searchParams.get(
          'cursor',
        );
        cursors.push(cursor);
        return response(page(cursor === null ? 'new-head' : 'new-tail', now, nextCursor));
      });
      activate();
      await until(() => idle() && read()?.pages[0].items[0].id === 'new-head');
      assert.deepEqual(cursors, nextCursor === null ? [null] : [null, 'repeated']);
      assert.deepEqual(
        read()?.pageParams,
        nextCursor === null ? [null] : [null, 'repeated'],
      );
      assert.equal(read()?.pages.length, nextCursor === null ? 1 : 2);
      await flush();
      assert.equal(cursors.length, nextCursor === null ? 1 : 2);
    }
  });

  it('waits for pagination rather than cancelling or replacing a next-page request', async (t) => {
    const { client, activate, read, idle } = setup(t, data(page('old-head', 1, 'next')));
    const tail = pending<Response>();
    const cursors: (string | null)[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const cursor = new URL(String(input), 'https://example.com').searchParams.get(
        'cursor',
      );
      cursors.push(cursor);
      if (cursor === 'next') return tail.promise;
      return response(
        cursor === null ? page('new-head', now, 'renewed') : page('new-tail'),
      );
    });
    const observer = new InfiniteQueryObserver(
      client,
      postListOptions(client, scope, filters),
    );
    const unsubscribe = observer.subscribe(() => {});
    t.after(() => {
      unsubscribe();
      observer.destroy();
    });
    const loading = observer.fetchNextPage();
    activate();
    await flush();
    assert.deepEqual(cursors, ['next']);
    assert.equal(read()?.pages[0].items[0].id, 'old-head');
    tail.resolve(response(page('paginated-tail')));
    await loading;
    await until(() => idle() && read()?.pages[0].items[0].id === 'new-head');
    assert.deepEqual(cursors, ['next', null, 'renewed']);
    assert.deepEqual(read()?.pageParams, [null, 'renewed']);
  });

  it('does not refresh or reuse queued SSR content after pagination loses connected-post access', async (t) => {
    const connectedFilters: PostListFilters = {
      ...filters,
      connectedToPostId: 'source-post',
      connectedPostType: 'all',
    };
    const connectedKey = postListKey(scope, connectedFilters);
    for (const status of [403, 404]) {
      const { client, observer, activate, read, idle } = setup(
        t,
        data(page('previously-readable', 1, 'next')),
        connectedFilters,
      );
      const before = read();
      const tail = pending<Response>();
      const cursors: (string | null)[] = [];
      t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
        const cursor = new URL(String(input), 'https://example.com').searchParams.get(
          'cursor',
        );
        cursors.push(cursor);
        return cursor === 'next' ? tail.promise : response(page('unexpected-rest'));
      });
      const pagination = observer.fetchNextPage();
      activate({ initialPage: page('forbidden-SSR-head') });
      await flush();
      assert.deepEqual(cursors, ['next']);
      tail.resolve(Response.json({ error: 'source unavailable' }, { status }));
      await pagination;
      await until(idle);
      await flush();
      assert.ok(
        client.getQueryState(connectedKey)?.error instanceof
          PostConnectionsUnavailableError,
      );
      assert.equal(client.getQueryState(connectedKey)?.status, 'error');
      assert.equal(read(), before);
      assert.deepEqual(cursors, ['next']);
    }
  });

  it('does not refresh or consume queued SSR content after pagination reports a changed scope', async (t) => {
    const { client, observer, activate, read, idle } = setup(
      t,
      data(page('old-scope-head', 1, 'next')),
    );
    const before = read();
    const tail = pending<Response>();
    const cursors: (string | null)[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const cursor = new URL(String(input), 'https://example.com').searchParams.get(
        'cursor',
      );
      cursors.push(cursor);
      return cursor === 'next' ? tail.promise : response(page('unexpected-rest'));
    });
    const pagination = observer.fetchNextPage();
    activate({ initialPage: page('stale-scope-SSR-head') });
    await flush();
    assert.deepEqual(cursors, ['next']);
    tail.resolve(Response.json({ code: 'LIST_SCOPE_CHANGED', scope }, { status: 409 }));
    await pagination;
    await until(idle);
    await flush();
    assert.ok(client.getQueryState(key)?.error instanceof ListScopeChangedError);
    assert.equal(client.getQueryState(key)?.status, 'error');
    assert.equal(read(), before);
    assert.deepEqual(cursors, ['next']);
  });

  it('deduplicates simultaneous activations and a Strict Mode remount', async (t) => {
    const { activate, read, idle } = setup(t);
    const waiting = pending<Response>();
    const fetch = t.mock.method(globalThis, 'fetch', async () => waiting.promise);
    const dispose = activate({ activationId: 'visit-1' });
    dispose();
    activate({ activationId: 'visit-1' });
    activate({ activationId: 'another-observer' });
    await until(() => fetch.mock.callCount() === 1);
    waiting.resolve(response(page('once')));
    await until(() => idle() && read()?.pages[0].items[0].id === 'once');
    assert.equal(fetch.mock.callCount(), 1);
  });

  it('refreshes again after a real observer unmount cancels a request during rapid reentry', async (t) => {
    const { client, observer, activate, read, idle } = setup(t);
    const oldResponse = pending<Response>();
    let requests = 0;
    t.mock.method(globalThis, 'fetch', async () => {
      requests++;
      return requests === 1 ? oldResponse.promise : response(page('reentry-head'));
    });
    const dispose = activate({ activationId: 'same-visit' });
    await until(() => requests === 1);
    dispose();
    observer.destroy();
    const replacement = new InfiniteQueryObserver(client, {
      ...postListOptions(client, scope, filters),
      staleTime: Infinity,
    });
    const unsubscribe = replacement.subscribe(() => {});
    t.after(() => {
      unsubscribe();
      replacement.destroy();
    });
    activate({ activationId: 'same-visit' });
    await until(() => requests === 2 && idle());
    assert.equal(read()?.pages[0].items[0].id, 'reentry-head');
    const currentSnapshot = read();
    oldResponse.resolve(response(page('canceled-late-head')));
    await flush();
    assert.equal(read(), currentSnapshot);
    assert.equal(requests, 2);
  });

  it('keeps cache after a failed refresh without looping, then retries on a later visit', async (t) => {
    const { activate, read, idle } = setup(t);
    const before = read();
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: 'offline' }, { status: 503 }),
    );
    const dispose = activate({ activationId: 'visit-1' });
    await until(() => fetch.mock.callCount() === 1 && idle());
    await flush();
    assert.equal(read(), before);
    assert.equal(fetch.mock.callCount(), 1);
    dispose();
    activate({ activationId: 'visit-2' });
    await until(() => fetch.mock.callCount() === 2 && idle());
    assert.equal(read(), before);
  });

  it('rejects a response with another viewer or language scope without replacing cache', async (t) => {
    for (const actualScope of [
      { ...scope, viewerId: 'viewer-b' },
      { ...scope, language: 'ja' },
    ]) {
      const { activate, read, idle } = setup(t);
      const before = read();
      const fetch = t.mock.method(globalThis, 'fetch', async () =>
        response(page('another-scope'), actualScope),
      );
      activate();
      await until(() => fetch.mock.callCount() === 1 && idle());
      assert.equal(read(), before);
    }
  });

  it('records explicit connected-post access loss for the page visibility guard', async (t) => {
    const connectedFilters: PostListFilters = {
      ...filters,
      connectedToPostId: 'source-post',
      connectedPostType: 'all',
    };
    const connectedKey = postListKey(scope, connectedFilters);
    for (const status of [403, 404]) {
      const { client, activate, read, idle } = setup(
        t,
        data(page('previously-readable', 1)),
        connectedFilters,
      );
      const fetch = t.mock.method(globalThis, 'fetch', async () =>
        Response.json({ error: 'source unavailable' }, { status }),
      );
      activate();
      await until(() => fetch.mock.callCount() === 1 && idle());
      assert.ok(
        client.getQueryState(connectedKey)?.error instanceof
          PostConnectionsUnavailableError,
      );
      assert.equal(read()?.pages[0].items[0].id, 'previously-readable');
    }
  });

  it('retains an optimistic edit while accepting updated ordering and other server items', async (t) => {
    const { client, activate, read, idle } = setup(t);
    const saving = pending<void>();
    const actions = createListCacheActions<SafePost, HomePostsPage['resources']>(client, {
      queryKey: key,
      exact: true,
    });
    const mutation = actions.optimistic(
      { type: 'update', id: 'cached', update: { title: 'optimistic-title' } },
      () => saving.promise,
    );
    await until(() => read()?.pages[0].items[0].title === 'optimistic-title');
    t.mock.method(globalThis, 'fetch', async () =>
      response({
        ...page('new-first'),
        items: [
          ...page('new-first').items,
          { id: 'cached', title: 'old-server-title' } as SafePost,
        ],
      }),
    );
    activate();
    await until(() => idle() && read()?.pages[0].items[0].id === 'new-first');
    assert.equal(read()?.pages[0].items[1].title, 'optimistic-title');
    assert.equal(read()?.pages[0].fetchedAt, now);
    saving.resolve();
    await mutation;
    assert.equal(read()?.pages[0].items[1].title, 'optimistic-title');
  });

  it('does not restore old cache when a refresh resolves after session reset', async (t) => {
    const { client, activate } = setup(t);
    const waiting = pending<Response>();
    const fetch = t.mock.method(globalThis, 'fetch', async () => waiting.promise);
    activate();
    await until(() => fetch.mock.callCount() === 1);
    const removed = client.getQueryCache().find({ queryKey: key, exact: true });
    t.after(() => removed?.destroy());
    resetListSession(client, false);
    setListSession(client, { ...scope, viewerId: 'viewer-b' });
    waiting.resolve(response(page('late-private-data')));
    await flush();
    assert.equal(client.getQueryData(key), undefined);
  });

  it('reuses a freshly loaded server head and only requests the new subsequent cursor', async (t) => {
    const { activate, read, idle } = setup(
      t,
      data(page('old-head', 1, 'old-next'), page('old-tail', 2)),
    );
    const cursors: (string | null)[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const cursor = new URL(String(input), 'https://example.com').searchParams.get(
        'cursor',
      );
      cursors.push(cursor);
      return response(page('new-tail'));
    });
    activate({ initialPage: Promise.resolve(page('server-head', now, 'server-next')) });
    await until(() => idle() && read()?.pages[0].items[0].id === 'server-head');
    assert.deepEqual(cursors, ['server-next']);
    assert.deepEqual(read()?.pageParams, [null, 'server-next']);
  });

  it('waits for a pending server head and falls back to REST when that head fails', async (t) => {
    const { activate, read, idle } = setup(t);
    const bootstrap = pending<HomePostsPage>();
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      response(page('fallback-head')),
    );
    activate({ initialPage: bootstrap.promise });
    await flush();
    assert.equal(fetch.mock.callCount(), 0);
    bootstrap.reject(new Error('server head failed'));
    await until(() => idle() && read()?.pages[0].items[0].id === 'fallback-head');
    assert.equal(fetch.mock.callCount(), 1);
  });

  it('rejects a deferred server head if a newer cached snapshot arrived while awaiting it', async (t) => {
    const { client, activate, read, idle } = setup(t);
    const bootstrap = pending<HomePostsPage>();
    const api = pending<Response>();
    const fetch = t.mock.method(globalThis, 'fetch', async () => api.promise);
    activate({ initialPage: bootstrap.promise });
    await flush();
    assert.equal(fetch.mock.callCount(), 0);
    client.setQueryData(key, data(page('newer-cache', now)));
    const newerSnapshot = read();
    bootstrap.resolve(page('late-older-server', now - 1));
    await until(() => fetch.mock.callCount() === 1);
    assert.equal(read(), newerSnapshot);
    assert.equal(read()?.pages[0].items[0].id, 'newer-cache');
    api.resolve(response(page('fresh-api', now + 1)));
    await until(() => idle() && read()?.pages[0].items[0].id === 'fresh-api');
    assert.equal(fetch.mock.callCount(), 1);
  });

  it('does not overwrite a fresh cached head with an older server loader result', async (t) => {
    const { activate, read } = setup(t, data(page('fresh-cache')));
    const before = read();
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      assert.fail('unexpected refresh'),
    );
    activate({ initialPage: page('older-server-head', now - 1) });
    await flush();
    assert.equal(fetch.mock.callCount(), 0);
    assert.equal(read(), before);
  });
});
