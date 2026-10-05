/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InfiniteQueryObserver } from '@tanstack/react-query';

import { createQueryClient } from '../query-client';
import { loadCachedList } from './cached-list-loader';
import {
  createInfiniteListOptions,
  seedStreamedList,
  uniqueListItems,
} from './infinite-list';
import { getListSession, resetListSession, setListSession } from './list-session';
import type { InfiniteListData, ListPage } from './types';

const scope = { viewerId: null, language: 'ko' };
const key = ['lists', 'channels', scope] as const;
const page = (
  id: string,
  nextCursor: string | null = null,
): ListPage<{ id: string; name: string }, { icons: Record<string, string> }> => ({
  items: [{ id, name: id }],
  nextCursor,
  resources: { icons: { [id]: 'icon' } },
  fetchedAt: 100,
});
const pending = <T>() => {
  let resolve: (value: T) => void;
  let reject: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve: resolve!, reject: reject! };
};

describe('streamed infinite list cache (channel-shaped fixture)', () => {
  it('seeds an empty success and never replaces multi-page edits with a later timestamp', () => {
    const client = createQueryClient();
    const first = { ...page('one'), items: [] };
    seedStreamedList(client, key, first);
    assert.deepEqual(client.getQueryData(key), { pages: [first], pageParams: [null] });
    const existing = { pages: [page('edited'), page('two')], pageParams: [null, 'next'] };
    client.setQueryData(key, existing, { updatedAt: 123 });
    const cached = client.getQueryData(key);
    seedStreamedList(client, key, { ...page('old'), fetchedAt: 999_999 });
    assert.equal(client.getQueryData(key), cached);
    assert.equal(client.getQueryState(key)?.dataUpdatedAt, 123);
    client.clear();
  });

  it('rejects late bootstrap after an authentication reset even if the cache is absent', () => {
    const client = createQueryClient();
    setListSession(client, scope);
    const epoch = getListSession(client).generation;
    resetListSession(client);
    assert.equal(seedStreamedList(client, key, page('private'), epoch), false);
    assert.equal(client.getQueryData(key), undefined);
    client.clear();
  });

  it('creates isolated clients for parallel server renders', () => {
    const first = createQueryClient();
    const second = createQueryClient();
    seedStreamedList(first, key, page('only-first-viewer'));
    assert.equal(second.getQueryData(key), undefined);
    first.clear();
    second.clear();
  });

  it('restores the complete cached list without a server hop or timestamp reset', async () => {
    const client = createQueryClient();
    setListSession(client, scope);
    const data = { pages: [page('one'), page('two')], pageParams: [null, 'next'] };
    client.setQueryData(key, data, { updatedAt: 123 });
    const result = await loadCachedList({
      client,
      request: new Request('https://example.com/'),
      queryKey: () => key,
      serverLoader: async () => assert.fail('unexpected loader'),
    });
    assert.equal(result.page, undefined);
    assert.equal(client.getQueryData(key), data);
    assert.equal(client.getQueryState(key)?.dataUpdatedAt, 123);
    client.clear();
  });

  it('loads the explicit language instead of reusing another locale list', async () => {
    const client = createQueryClient();
    setListSession(client, scope);
    client.setQueryData(key, { pages: [page('old-locale')], pageParams: [null] });
    const requested = { viewerId: null, language: 'ja' };
    let called = false;
    const result = await loadCachedList({
      client,
      request: new Request('https://example.com/ja'),
      queryKey: () => key,
      serverLoader: async () => {
        called = true;
        return { scope: requested, page: Promise.resolve(page('new-locale')) };
      },
    });
    assert.equal(called, true);
    assert.equal(result.scope.language, 'ja');
    assert.equal((await result.page)?.items[0].id, 'new-locale');
    client.clear();
  });

  it('returns an unresolved first page immediately and forced retry obtains a different promise', async () => {
    const client = createQueryClient();
    const first = pending<ReturnType<typeof page>>();
    const options = {
      client,
      request: new Request('https://example.com/'),
      queryKey: () => key,
    };
    const result = await loadCachedList({
      ...options,
      serverLoader: async () => ({ scope, page: first.promise }),
    });
    assert.equal(result.page, first.promise);
    first.reject(new Error('offline'));
    await assert.rejects(result.page, /offline/);
    const retry = await loadCachedList({
      ...options,
      force: true,
      serverLoader: async () => ({ scope, page: Promise.resolve(page('recovered')) }),
    });
    assert.equal((await retry.page).items[0].id, 'recovered');
    client.clear();
  });

  it('does not let an older loader reinstate a logged-out session', async () => {
    const client = createQueryClient();
    const envelope = pending<{
      scope: typeof scope;
      page: Promise<ReturnType<typeof page>>;
    }>();
    const result = loadCachedList({
      client,
      request: new Request('https://example.com/'),
      queryKey: () => key,
      serverLoader: () => envelope.promise,
    });
    resetListSession(client);
    envelope.resolve({ scope, page: Promise.resolve(page('late')) });
    await assert.rejects(result, (error: Response) => error.status === 409);
    assert.equal(getListSession(client).session, undefined);
    client.clear();
  });

  it('retains prior pages on pagination failure, retries the same cursor, and stops repeated cursors', async () => {
    const client = createQueryClient();
    seedStreamedList(client, key, page('one', 'next'));
    const cursors: (string | null)[] = [];
    let fail = true;
    const observer = new InfiniteQueryObserver(
      client,
      createInfiniteListOptions({
        queryKey: key,
        fetchPage: async ({ cursor }) => {
          cursors.push(cursor);
          if (fail) throw new Error('temporary page failure');
          return {
            ...page('two', 'next'),
            items: [...page('one').items, ...page('two').items],
          };
        },
      }),
    );
    const unsubscribe = observer.subscribe(() => {});
    await observer.fetchNextPage();
    assert.equal(observer.getCurrentResult().isFetchNextPageError, true);
    assert.equal(observer.getCurrentResult().data.pages.length, 1);
    fail = false;
    await observer.fetchNextPage();
    const result = observer.getCurrentResult();
    assert.deepEqual(cursors, ['next', 'next']);
    assert.equal(result.data.pages.length, 2);
    assert.equal(result.hasNextPage, false);
    assert.deepEqual(
      uniqueListItems(result.data).map((item) => item.id),
      ['one', 'two'],
    );
    unsubscribe();
    client.clear();
  });

  it('clears only list queries when the viewer changes', () => {
    const client = createQueryClient();
    setListSession(client, scope);
    seedStreamedList(client, key, page('old'));
    client.setQueryData(['wallet-chain'], 1);
    setListSession(client, { ...scope, viewerId: 'another' });
    assert.equal(client.getQueryData<InfiniteListData<unknown, unknown>>(key), undefined);
    assert.equal(client.getQueryData(['wallet-chain']), 1);
    client.clear();
  });
});
