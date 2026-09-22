import assert from 'node:assert/strict';
import { it } from 'node:test';

import { type InfiniteData, QueryClient, QueryObserver } from '@tanstack/react-query';

import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';

import { blockedUsersKey, type BlockedUsersPage } from './blocked-users.api';
import { updateBlockedUsersCache } from './blocked-users-cache';

it('updates the blocked list and expires only the viewer’s affected feeds after unblock', async (t) => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  t.after(() => client.clear());
  setListSession(client, { viewerId: 'viewer', language: 'ko' });
  const key = blockedUsersKey('viewer');
  const rows = {
    pages: [{ items: [{ id: 'target' }, { id: 'keep' }], cursor: 'next' }],
    pageParams: [null],
  } as InfiniteData<BlockedUsersPage, string | null>;
  client.setQueryData(key, rows);
  client.setQueryData(blockedUsersKey('other'), rows);
  const feed = ['lists', 'posts', { viewerId: 'viewer' }, { excludeBlockedUsers: true }];
  const protectedKeys = [
    [
      'lists',
      'posts',
      { viewerId: 'viewer' },
      { excludeBlockedUsers: false, authorId: 'target' },
    ],
    ['lists', 'posts', { viewerId: 'viewer' }, { postId: 'detail' }],
    ['lists', 'posts', { viewerId: 'other' }, { excludeBlockedUsers: true }],
  ];
  for (const queryKey of [feed, ...protectedKeys])
    client.setQueryData(queryKey, { cached: true });
  await updateBlockedUsersCache(
    client,
    'viewer',
    getListSession(client).generation,
    'target',
  );
  assert.deepEqual(client.getQueryData<typeof rows>(key)?.pages[0].items, [
    { id: 'keep' },
  ]);
  assert.equal(client.getQueryData<typeof rows>(key)?.pages[0].cursor, 'next');
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
  assert.equal(client.getQueryData(feed), undefined);
  protectedKeys.forEach((queryKey) => assert.ok(client.getQueryData(queryKey)));
  assert.equal(client.getQueryState(blockedUsersKey('other'))?.isInvalidated, false);
});
it('invalidates the management list after blocking and ignores previous sessions', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, { viewerId: 'viewer', language: 'ko' });
  const key = blockedUsersKey('viewer');
  client.setQueryData(key, { pages: [], pageParams: [] });
  const generation = getListSession(client).generation;
  await updateBlockedUsersCache(client, 'viewer', generation);
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
  resetListSession(client, false);
  setListSession(client, { viewerId: 'viewer', language: 'ko' });
  client.setQueryData(key, { pages: [], pageParams: [] });
  await updateBlockedUsersCache(client, 'viewer', generation, 'target');
  assert.equal(client.getQueryState(key)?.isInvalidated, false);
});
it('refetches active feeds after unblock instead of deleting their observers', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, { viewerId: 'viewer', language: 'ko' });
  const key = ['lists', 'posts', { viewerId: 'viewer' }, { excludeBlockedUsers: true }];
  client.setQueryData(key, { items: [] });
  let reads = 0;
  const observer = new QueryObserver(client, {
    queryKey: key,
    staleTime: Infinity,
    queryFn: async () => {
      reads++;
      return { items: ['restored'] };
    },
  });
  const unsubscribe = observer.subscribe(() => {});
  t.after(unsubscribe);
  await updateBlockedUsersCache(
    client,
    'viewer',
    getListSession(client).generation,
    'target',
  );
  for (let i = 0; i < 10; i++) await Promise.resolve();
  assert.equal(reads, 1);
  assert.deepEqual(client.getQueryData(key), { items: ['restored'] });
});
