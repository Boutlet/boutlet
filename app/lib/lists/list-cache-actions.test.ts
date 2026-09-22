/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { createListCacheActions } from './list-cache-actions';
import type { InfiniteListData } from './types';

type Item = { id: string; title: string; count: number };
type Resources = { files: string[] };
type Data = InfiniteListData<Item, Resources>;
const key = ['lists', 'posts', 'anonymous', { sort: 'latest' }] as const;
const item = (id: string, count = 0): Item => ({ id, title: id, count });
function data(...pages: Item[][]): Data {
  return {
    pages: pages.map((items, index) => ({
      items,
      nextCursor: `cursor-${index + 1}`,
      resources: { files: [`file-${index}`] },
      fetchedAt: 100 + index,
    })),
    pageParams: pages.map((_, index) => (index ? `cursor-${index}` : null)),
  };
}
function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Value>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
function setup(initial = data([item('a')])) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  client.setQueryData(key, initial);
  const actions = createListCacheActions<Item, Resources>(client, {
    queryKey: key,
    exact: true,
  });
  const read = () => client.getQueryData<Data>(key)!;
  const items = () => read().pages.flatMap((page) => page.items);
  return { client, actions, read, items };
}
async function started() {
  // cancelQueries and transaction setup each take a promise turn.
  for (let turn = 0; turn < 8; turn++) await Promise.resolve();
}

describe('shared infinite list cache actions', () => {
  it('treats initial and later pages equally while preserving cursors and resources', async () => {
    const initial = data([item('a')], [item('b'), item('a')]);
    const { actions, read, items } = setup(initial);
    await actions.update('b', { title: 'edited' });
    assert.deepEqual(
      items().map((value) => value.id),
      ['a', 'b'],
    );
    assert.equal(items()[1].title, 'edited');
    await actions.insert(item('b', 9));
    await actions.insert(item('c'), { position: 'end' });
    await actions.remove('a');
    assert.deepEqual(
      items().map((value) => value.id),
      ['b', 'c'],
    );
    assert.equal(items()[0].count, 9);
    assert.deepEqual(read().pageParams, initial.pageParams);
    assert.deepEqual(
      read().pages.map((page) => page.resources),
      initial.pages.map((page) => page.resources),
    );
    assert.deepEqual(
      read().pages.map((page) => page.nextCursor),
      initial.pages.map((page) => page.nextCursor),
    );
    assert.deepEqual(
      read().pages.map((page) => page.fetchedAt),
      [100, 101],
    );
  });

  it('inserts into an empty success without constructing absent query caches', async () => {
    const { client, actions, items } = setup(data([]));
    await actions.insert(item('a'));
    assert.deepEqual(items(), [item('a')]);
    const absent = ['lists', 'channels', 'anonymous'];
    await createListCacheActions<Item>(client, { queryKey: absent }).insert(item('b'));
    assert.equal(client.getQueryData(absent), undefined);
  });

  it('uses query filters for cross-list updates without touching another viewer', async () => {
    const { client } = setup();
    const otherFeed = ['lists', 'posts', 'anonymous', { sort: 'popular' }];
    const privateFeed = ['lists', 'posts', 'another-user'];
    client.setQueryData(otherFeed, data([item('a')]));
    client.setQueryData(privateFeed, data([item('a')]));
    const actions = createListCacheActions<Item>(client, {
      queryKey: ['lists', 'posts', 'anonymous'],
    });
    await actions.update('a', { title: 'updated everywhere public' });
    assert.equal(
      client.getQueryData<Data>(key)!.pages[0].items[0].title,
      'updated everywhere public',
    );
    assert.equal(
      client.getQueryData<Data>(otherFeed)!.pages[0].items[0].title,
      'updated everywhere public',
    );
    assert.equal(client.getQueryData<Data>(privateFeed)!.pages[0].items[0].title, 'a');
  });

  it('keeps a later successful edit when an earlier optimistic request fails', async () => {
    const { client, actions, items } = setup();
    const first = deferred<void>();
    const second = deferred<void>();
    const older = actions.optimistic(
      {
        type: 'update',
        id: 'a',
        update: (value) => ({ ...value, count: value.count + 1 }),
      },
      () => first.promise,
    );
    // Another hook instance must share ordering with this one.
    const otherActions = createListCacheActions<Item>(client, { queryKey: key });
    const newer = otherActions.optimistic(
      {
        type: 'update',
        id: 'a',
        update: (value) => ({ ...value, count: value.count + 2 }),
      },
      () => second.promise,
    );
    await started();
    assert.equal(items()[0].count, 3);
    second.resolve();
    await newer;
    assert.equal(items()[0].count, 3);
    first.reject(new Error('older request failed'));
    await assert.rejects(older, /older request failed/);
    assert.equal(items()[0].count, 2);
  });

  it('does not resurrect a later successful deletion during an older rollback', async () => {
    const { actions, items } = setup();
    const first = deferred<void>();
    const older = actions.optimistic(
      { type: 'update', id: 'a', update: { count: 1 } },
      () => first.promise,
    );
    await started();
    await actions.optimistic({ type: 'remove', id: 'a' }, async () => undefined);
    assert.deepEqual(items(), []);
    first.reject(new Error('failed'));
    await assert.rejects(older);
    assert.deepEqual(items(), []);
  });

  it('rebases a later optimistic edit onto the earlier server-confirmed value', async () => {
    const { actions, items } = setup();
    const first = deferred<Item>();
    const second = deferred<void>();
    const older = actions.optimistic(
      { type: 'update', id: 'a', update: { count: 1 } },
      () => first.promise,
      {
        reconcile: (confirmed) => ({ type: 'replace', id: 'a', item: confirmed }),
      },
    );
    const newer = actions.optimistic(
      {
        type: 'update',
        id: 'a',
        update: (value) => ({ ...value, count: value.count + 2 }),
      },
      () => second.promise,
    );
    await started();
    first.resolve(item('a', 10));
    await older;
    assert.equal(items()[0].count, 12);
    second.reject(new Error('failed'));
    await assert.rejects(newer);
    assert.equal(items()[0].count, 10);
  });

  it('reconciles a temporary ID while retaining a concurrent edit and later rollback', async () => {
    const { actions, items } = setup(data([]));
    const create = deferred<Item>();
    const edit = deferred<void>();
    const creating = actions.optimistic(
      { type: 'insert', item: item('temporary') },
      () => create.promise,
      {
        reconcile: (confirmed) => ({ type: 'replace', id: 'temporary', item: confirmed }),
      },
    );
    await started();
    const editing = actions.optimistic(
      { type: 'update', id: 'temporary', update: { title: 'editing' } },
      () => edit.promise,
    );
    await started();
    create.resolve(item('real'));
    await creating;
    assert.deepEqual(items(), [{ ...item('real'), title: 'editing' }]);
    edit.reject(new Error('edit failed'));
    await assert.rejects(editing);
    assert.deepEqual(items(), [item('real')]);
  });

  it('accepts a next page without double-applying an optimistic functional updater', async () => {
    const { client, actions, read, items } = setup();
    const edit = deferred<void>();
    const editing = actions.optimistic(
      {
        type: 'update',
        id: 'a',
        update: (value) => ({ ...value, count: value.count + 1 }),
      },
      () => edit.promise,
    );
    await started();
    const previous = read();
    client.setQueryData(key, {
      ...previous,
      pages: [...previous.pages, data([item('b')]).pages[0]],
      pageParams: [null, 'cursor-1'],
    });
    assert.deepEqual(items(), [item('a', 1), item('b')]);
    edit.reject(new Error('edit failed'));
    await assert.rejects(editing);
    assert.deepEqual(items(), [item('a'), item('b')]);
    assert.deepEqual(read().pageParams, [null, 'cursor-1']);
  });

  it('restores an optimistic deletion after a concurrent next-page request and rollback', async () => {
    const { client, actions, read, items } = setup(data([item('a'), item('b')]));
    const request = deferred<void>();
    const deleting = actions.optimistic(
      { type: 'remove', id: 'a' },
      () => request.promise,
    );
    await started();
    const previous = read();
    client.setQueryData(key, {
      ...previous,
      pages: [...previous.pages, data([item('c')]).pages[0]],
      pageParams: [null, 'cursor-1'],
    });
    assert.deepEqual(
      items().map((value) => value.id),
      ['b', 'c'],
    );
    request.reject(new Error('delete failed'));
    await assert.rejects(deleting);
    assert.deepEqual(
      items().map((value) => value.id),
      ['a', 'b', 'c'],
    );
  });

  it('cancels an in-flight query before editing, ignoring its late response', async () => {
    const { client, actions, items } = setup();
    const fetching = deferred<Data>();
    const fetch = client.fetchQuery({ queryKey: key, queryFn: () => fetching.promise });
    void fetch.catch(() => undefined);
    await actions.update('a', { count: 2 });
    fetching.resolve(data([item('a', 99)]));
    await fetch.catch(() => undefined);
    await started();
    assert.equal(items()[0].count, 2);
  });

  it('does not attach a pre-reset mutation to a replacement query while cancellation yields', async (t) => {
    const { client, actions, read } = setup();
    const cancellation = deferred<void>();
    t.mock.method(client, 'cancelQueries', () => cancellation.promise);
    const editing = actions.optimistic(
      { type: 'update', id: 'a', update: { title: 'old-session edit' } },
      async () => undefined,
    );
    client.removeQueries({ queryKey: key, exact: true });
    client.setQueryData(key, data([{ ...item('a'), title: 'new-session data' }]));
    const fresh = read();
    cancellation.resolve();
    await editing;
    assert.equal(read(), fresh);
    assert.equal(read().pages[0].items[0].title, 'new-session data');
  });

  it('does not recreate cleared data after logout or overwrite a newly seeded cache', async () => {
    const { client, actions, items } = setup();
    const request = deferred<Item>();
    const editing = actions.optimistic(
      { type: 'update', id: 'a', update: { count: 1 } },
      () => request.promise,
      {
        reconcile: (confirmed) => ({ type: 'replace', id: 'a', item: confirmed }),
      },
    );
    await started();
    client.removeQueries({ queryKey: key });
    client.setQueryData(key, data([item('new-session')]));
    request.resolve(item('a', 100));
    await editing;
    assert.deepEqual(items(), [item('new-session')]);
  });
});
