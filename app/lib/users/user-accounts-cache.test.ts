import assert from 'node:assert/strict';
import { it } from 'node:test';

import { type InfiniteData, QueryClient, QueryObserver } from '@tanstack/react-query';

import type { UserAccountPreview } from '~/common/types/data.types';
import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';

import { accountsKey, type WalletAccountsPage } from './user-accounts.api';
import { refreshUserAccounts } from './user-accounts-cache';

type Data = InfiniteData<WalletAccountsPage, string | null>;
const account = (
  id: string,
  kind: 'EOA' | 'SMART_ACCOUNT' = 'EOA',
  primary = false,
): UserAccountPreview => ({
  id,
  caip: 'eip155:91342',
  address: `0x${'a'.repeat(40)}`,
  kind,
  isPrimary: primary,
  label: null,
  verifiedAt: '2026-10-05T00:00:00.000Z',
  createdAt: '2026-10-04T00:00:00.000Z',
  updatedAt: '2026-10-05T00:00:00.000Z',
});
const oldPrimary = account('smart', 'SMART_ACCOUNT', true);
const target = account('target');
const keep = account('keep');
const rows = (items: UserAccountPreview[]): Data => ({
  pages: [
    { items: items.slice(0, 1), cursor: 'next' },
    { items: items.slice(1), cursor: null },
  ],
  pageParams: [null, 'next'],
});
const keys = [
  accountsKey('viewer'),
  accountsKey('viewer', 'EOA'),
  accountsKey('viewer', 'SMART_ACCOUNT'),
];
const values = [
  rows([oldPrimary, target, keep]),
  rows([target, keep]),
  rows([oldPrimary]),
];

function fixture() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  setListSession(client, { viewerId: 'viewer', language: 'ko' });
  keys.forEach((key, index) => client.setQueryData(key, values[index]));
  client.setQueryData(accountsKey('other'), values[0]);
  const unrelated = ['lists', 'posts', { viewerId: 'viewer' }];
  client.setQueryData(unrelated, { keep: true });
  return { client, generation: getListSession(client).generation, unrelated };
}

it('updates a confirmed label in every cached kind/page without touching other wallets or viewers', async (t) => {
  const { client, generation, unrelated } = fixture();
  t.after(() => client.clear());
  const renamed = { ...target, label: 'Home', updatedAt: '2026-10-05T01:00:00.000Z' };
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'label',
    account: renamed,
  });
  keys.forEach((key, index) => {
    const data = client.getQueryData<Data>(key)!;
    assert.deepEqual(data.pageParams, values[index].pageParams);
    assert.deepEqual(
      data.pages.map((page) => page.cursor),
      values[index].pages.map((page) => page.cursor),
    );
    assert.deepEqual(
      data.pages.flatMap((page) => page.items),
      values[index].pages
        .flatMap((page) => page.items)
        .map((item) => (item.id === target.id ? renamed : item)),
    );
    assert.equal(client.getQueryState(key)?.isInvalidated, true);
  });
  assert.deepEqual(client.getQueryData(accountsKey('other')), values[0]);
  assert.equal(client.getQueryState(accountsKey('other'))?.isInvalidated, false);
  assert.deepEqual(client.getQueryData(unrelated), { keep: true });
  assert.equal(client.getQueryState(unrelated)?.isInvalidated, false);
  assert.equal(target.label, null);
});

it('clears the previous primary across all filters without inserting the new primary into an incompatible filter', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  const primary = { ...target, isPrimary: true };
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'primary',
    account: primary,
  });
  const all = client.getQueryData<Data>(keys[0])!.pages.flatMap((page) => page.items);
  assert.deepEqual(
    all.filter((item) => item.isPrimary).map((item) => item.id),
    [target.id],
  );
  const smart = client.getQueryData<Data>(keys[2])!.pages.flatMap((page) => page.items);
  assert.deepEqual(smart, [{ ...oldPrimary, isPrimary: false }]);
  assert.equal(
    smart.some((item) => item.id === target.id),
    false,
  );
  assert.equal(oldPrimary.isPrimary, true);
});

it('removes a revoked account from every page/filter while preserving continuation cursors and page parameters', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'remove',
    account: { ...target, caip: 'eip155:91342:revoked:2026-10-05T01:00:00.000Z' },
  });
  keys.forEach((key, index) => {
    const data = client.getQueryData<Data>(key)!;
    assert.deepEqual(data.pageParams, values[index].pageParams);
    assert.deepEqual(
      data.pages.map((page) => page.cursor),
      values[index].pages.map((page) => page.cursor),
    );
    assert.equal(
      data.pages.flatMap((page) => page.items).some((item) => item.id === target.id),
      false,
    );
    assert.equal(client.getQueryState(key)?.isInvalidated, true);
  });
});

it('refreshes all existing filters after linking without inventing a page or cached row from partial metadata', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  await refreshUserAccounts(client, 'viewer', generation);
  keys.forEach((key, index) => {
    assert.deepEqual(client.getQueryData(key), values[index]);
    assert.equal(client.getQueryState(key)?.isInvalidated, true);
  });
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'label',
    account: account('not-loaded'),
  });
  assert.equal(
    client
      .getQueryData<Data>(keys[0])!
      .pages.flatMap((page) => page.items)
      .some((item) => item.id === 'not-loaded'),
    false,
  );
  client.removeQueries({ queryKey: accountsKey('viewer').slice(0, 3) });
  await refreshUserAccounts(client, 'viewer', generation);
  assert.equal(
    client.getQueriesData({ queryKey: accountsKey('viewer').slice(0, 3) }).length,
    0,
  );
});

it('ignores old generations even when the same viewer signs back in, and never mutates another viewer session', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  resetListSession(client, false);
  setListSession(client, { viewerId: 'viewer', language: 'en' });
  client.setQueryData(keys[0], values[0]);
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'remove',
    account: target,
  });
  assert.deepEqual(client.getQueryData(keys[0]), values[0]);
  assert.equal(client.getQueryState(keys[0])?.isInvalidated, false);
  setListSession(client, { viewerId: 'other', language: 'en' });
  client.setQueryData(keys[0], values[0]);
  await refreshUserAccounts(client, 'viewer', getListSession(client).generation, {
    type: 'primary',
    account: { ...target, isPrimary: true },
  });
  assert.deepEqual(client.getQueryData(keys[0]), values[0]);
  assert.equal(client.getQueryState(keys[0])?.isInvalidated, false);
});

it('rechecks the login generation after asynchronous query cancellation before updating or invalidating', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  const cancel = client.cancelQueries.bind(client);
  let changed = false;
  t.mock.method(client, 'cancelQueries', async (filters) => {
    await cancel(filters);
    if (changed) return;
    changed = true;
    resetListSession(client, false);
    setListSession(client, { viewerId: 'viewer', language: 'ko' });
    client.setQueryData(keys[0], values[0]);
  });
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'remove',
    account: target,
  });
  assert.deepEqual(client.getQueryData(keys[0]), values[0]);
  assert.equal(client.getQueryState(keys[0])?.isInvalidated, false);
});

it('cancels in-flight reads across every kind so stale responses cannot overwrite confirmed mutations', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  const aborted: boolean[] = [];
  const pending = keys.map((key, index) =>
    client
      .fetchQuery({
        queryKey: key,
        staleTime: 0,
        queryFn: ({ signal }) =>
          new Promise<Data>(() => {
            aborted[index] = false;
            signal.addEventListener('abort', () => {
              aborted[index] = true;
            });
          }),
      })
      .catch(() => undefined),
  );
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'label',
    account: { ...target, label: 'Home' },
  });
  await Promise.all(pending);
  assert.deepEqual(aborted, [true, true, true]);
  assert.equal(
    client
      .getQueryData<Data>(keys[0])!
      .pages.flatMap((page) => page.items)
      .find((item) => item.id === target.id)?.label,
    'Home',
  );
});

it('refetches active filters from the server after the single-row primary response', async (t) => {
  const { client, generation } = fixture();
  t.after(() => client.clear());
  let reads = 0;
  const authoritative = rows([
    { ...oldPrimary, isPrimary: false },
    { ...target, isPrimary: true },
    keep,
    account('server-only'),
  ]);
  const observer = new QueryObserver(client, {
    queryKey: keys[0],
    staleTime: Infinity,
    queryFn: async () => {
      reads++;
      return authoritative;
    },
  });
  const unsubscribe = observer.subscribe(() => {});
  t.after(unsubscribe);
  await refreshUserAccounts(client, 'viewer', generation, {
    type: 'primary',
    account: { ...target, isPrimary: true },
  });
  assert.equal(reads, 1);
  assert.deepEqual(client.getQueryData(keys[0]), authoritative);
  assert.equal(client.getQueryState(keys[0])?.isInvalidated, false);
  assert.equal(client.getQueryState(keys[1])?.isInvalidated, true);
  assert.equal(client.getQueryState(keys[2])?.isInvalidated, true);
});
