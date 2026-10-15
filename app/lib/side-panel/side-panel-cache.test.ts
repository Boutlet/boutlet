import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import {
  removeBlockedAuthorFromFeeds,
  removePostFromCaches,
} from '~/lib/posts/actions/post-actions-cache';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';

import type { SidePanelData } from './side-panel.types';
import {
  fromSidePanelCache,
  type SidePanelCache,
  sidePanelKey,
  sidePanelOptions,
  toSidePanelCache,
} from './side-panel-cache';

const scope = { viewerId: 'viewer', language: 'ko' };
const request = { context: 'default' } as const;
const key = sidePanelKey(scope, request);
function fixture(): SidePanelData {
  const page: HomePostsPage = {
    items: [
      { id: 'remove', authorId: 'blocked' },
      { id: 'keep', authorId: 'other' },
    ] as SafePost[],
    nextCursor: null,
    fetchedAt: 123,
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
  return {
    scope,
    context: 'default',
    season: null,
    source: null,
    parent: null,
    recruitments: page,
    signals: null,
    missions: null,
    connections: null,
    stories: page,
    authors: null,
    topics: [],
    channels: [],
  };
}
test('deletion and blocking remove rows from all sections without reseeding from a metadata cache', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  client.setQueryData(key, toSidePanelCache(fixture()));
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'blocked');
  let data = fromSidePanelCache(client.getQueryData<SidePanelCache>(key)!);
  assert.deepEqual(
    data.recruitments?.items.map((p) => p.id),
    ['keep'],
  );
  assert.deepEqual(
    data.stories?.items.map((p) => p.id),
    ['keep'],
  );
  await removePostFromCaches(client, scope.viewerId, 'keep');
  data = fromSidePanelCache(client.getQueryData<SidePanelCache>(key)!);
  assert.equal(data.recruitments, null);
  assert.equal(data.stories, null);
});
test('a slow response started before blocking cannot restore the blocked author', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  client.setQueryData(key, toSidePanelCache(fixture()), { updatedAt: 0 });
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>((yes) => {
    resolve = yes;
  });
  t.mock.method(globalThis, 'fetch', () => pending);
  const fetching = client
    .fetchQuery(sidePanelOptions(client, scope, request))
    .catch(() => undefined);
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'blocked');
  resolve(Response.json(fixture()));
  await fetching;
  assert.deepEqual(
    fromSidePanelCache(client.getQueryData<SidePanelCache>(key)!).recruitments?.items.map(
      (p) => p.id,
    ),
    ['keep'],
  );
});
test('session reset clears metadata and posts together', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  client.setQueryData(key, toSidePanelCache(fixture()));
  resetListSession(client, false);
  assert.equal(client.getQueryData(key), undefined);
});
