/// <reference types="node" />
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import {
  commentsRootKey,
  getPostCommentsStore,
  seedPostComments,
} from './post-comments-cache';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const row = (id = 'server') => ({
  id,
  postId: 'post',
  authorId: 'viewer',
  author: null,
  parentCommentId: null,
  content: 'new',
  status: 'ACTIVE',
  createdAt: '2026-09-14T00:00:00Z',
  updatedAt: '2026-09-14T00:00:00Z',
  reactions: [],
  replies: [],
});
const scope: HomePostsScope = { viewerId: 'viewer', language: 'ko', theme: 'dark' };
const page = { items: [], cursor: null };
const key = (value: HomePostsScope, extra: object = {}) => [
  'lists',
  'posts',
  value,
  extra,
];
const list = (count: number) => ({
  pages: [{ items: [{ id: 'post', commentCount: count, viewCount: 0 }], cursor: null }],
  pageParams: [null],
});
function postCount(client: QueryClient, queryKey: readonly unknown[]) {
  return client.getQueryData<ReturnType<typeof list>>(queryKey)?.pages[0].items[0]
    .commentCount;
}
it('shares viewer/post state across presentations and preserves existing seed/cache', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  seedPostComments(client, { postId: 'post', scope, initialPage: page });
  const first = getPostCommentsStore(client, scope, 'post');
  first.setDraft('saved draft');
  const second = getPostCommentsStore(
    client,
    { ...scope, language: 'en', theme: 'light' },
    'post',
  );
  assert.equal(first, second);
  assert.equal(second.getSnapshot().draft, 'saved draft');
  const existing = client.getQueryData(commentsRootKey(scope, 'post'));
  seedPostComments(client, {
    postId: 'post',
    scope,
    initialPage: { items: [], cursor: 'stale' },
  });
  assert.equal(client.getQueryData(commentsRootKey(scope, 'post')), existing);
  assert.equal(first.getSnapshot().hasMore, false);
});
it('updates all matching post count caches including detail and rolls back only a failed comment', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const home = key(scope);
  const detail = key(scope, { postId: 'post' });
  const otherScope: HomePostsScope = { ...scope, viewerId: 'other' };
  const other = key(otherScope);
  client.setQueryData(home, list(5));
  client.setQueryData(detail, list(5));
  client.setQueryData(other, list(50));
  let resolve!: (response: Response) => void;
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((yes) => {
        resolve = yes;
      }),
  );
  seedPostComments(client, { postId: 'post', scope, initialPage: page });
  const store = getPostCommentsStore(client, scope, 'post');
  const pending = store.create({ content: 'new' });
  await tick();
  assert.equal(postCount(client, home), 6);
  assert.equal(postCount(client, detail), 6);
  assert.equal(postCount(client, other), 50);
  await createListCacheActions<{ id: string; commentCount: number; viewCount: number }>(
    client,
    { queryKey: ['lists', 'posts', { viewerId: 'viewer' }] },
  ).update('post', { viewCount: 22 });
  resolve(Response.json({}, { status: 500 }));
  await pending;
  assert.equal(postCount(client, home), 5);
  assert.equal(postCount(client, detail), 5);
  assert.equal(
    client.getQueryData<ReturnType<typeof list>>(home)?.pages[0].items[0].viewCount,
    22,
  );
  assert.equal(store.getSnapshot().comments[0].failed, true);
});
it('generation reset aborts old work, clears private drafts, and rejects old loader seeds', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const home = key(scope);
  client.setQueryData(home, list(5));
  let resolve!: (response: Response) => void;
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((yes) => {
        resolve = yes;
      }),
  );
  const generation = getListSession(client).generation;
  const store = getPostCommentsStore(client, scope, 'post');
  store.setDraft('private');
  const pending = store.create({ content: 'new' });
  await tick();
  resetListSession(client, false);
  client.setQueryData(home, list(100));
  resolve(Response.json(row()));
  await pending;
  seedPostComments(client, { postId: 'post', scope, initialPage: page, generation });
  assert.equal(postCount(client, home), 100);
  assert.equal(client.getQueryData(commentsRootKey(scope, 'post')), undefined);
  assert.equal(store.getSnapshot().draft, '');
  assert.equal(store.getSnapshot().comments.length, 0);
});

it('reconciles creates to the authoritative server count even on an idempotent retry', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const home = key(scope);
  client.setQueryData(home, list(9));
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...row(), postCommentCount: 9 }),
  );
  const store = getPostCommentsStore(client, scope, 'post');
  await store.create({ content: 'new' });
  assert.equal(postCount(client, home), 9);
});

it('clears private thread state on server-detected account mismatch and stops stale retries', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'COMMENT_VIEWER_CHANGED' }, { status: 409 }),
  );
  seedPostComments(client, { postId: 'post', scope, initialPage: page });
  const store = getPostCommentsStore(client, scope, 'post');
  store.setDraft('private draft');
  assert.equal(await store.create({ content: 'new' }), null);
  assert.equal(store.getSnapshot().draft, '');
  assert.equal(store.getSnapshot().comments.length, 0);
  assert.equal(store.getSnapshot().status, 'error');
  await store.ensureLoaded();
  await store.refresh();
  assert.equal(fetch.mock.callCount(), 1);
});

it('server viewer conflicts remove raw page caches and block late same-generation loader seeding', async (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  setListSession(client, scope);
  seedPostComments(client, { postId: 'post', scope, initialPage: page });
  seedPostComments(client, { postId: 'other-post', scope, initialPage: page });
  const other = getPostCommentsStore(client, scope, 'other-post');
  other.setDraft('other private draft');
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'COMMENT_VIEWER_CHANGED' }, { status: 409 }),
  );
  const store = getPostCommentsStore(client, scope, 'post');
  await store.refresh();
  assert.equal(client.getQueryData(commentsRootKey(scope, 'post')), undefined);
  assert.equal(client.getQueryData(commentsRootKey(scope, 'other-post')), undefined);
  assert.equal(other.getSnapshot().draft, '');
  seedPostComments(client, {
    postId: 'post',
    scope,
    initialPage: page,
    generation: getListSession(client).generation,
  });
  assert.equal(client.getQueryData(commentsRootKey(scope, 'post')), undefined);
  assert.equal(store.getSnapshot().status, 'error');
});

it('bounds inactive thread stores while retaining drafts and active subscribers', (t) => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const idle = getPostCommentsStore(client, scope, 'idle');
  const draft = getPostCommentsStore(client, scope, 'draft');
  draft.setDraft('keep');
  const active = getPostCommentsStore(client, scope, 'active');
  const unsubscribe = active.subscribe(() => {});
  for (let index = 0; index < 120; index++)
    getPostCommentsStore(client, scope, `post-${index}`);
  assert.notEqual(getPostCommentsStore(client, scope, 'idle'), idle);
  assert.equal(getPostCommentsStore(client, scope, 'draft'), draft);
  assert.equal(getPostCommentsStore(client, scope, 'active'), active);
  unsubscribe();
});
