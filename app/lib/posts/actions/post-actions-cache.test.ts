/// <reference types="node" />
import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';

import { QueryClient, type QueryKey, QueryObserver } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createListCacheActions } from '~/lib/lists/list-cache-actions';
import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { homePostsKey, type HomePostsResources } from '~/lib/posts/home-posts.types';
import { postDetailKey } from '~/lib/posts/post-detail';

import {
  invalidateEditedPost,
  removeBlockedAuthorFromFeeds,
  removePostFromCaches,
} from './post-actions-cache';

type Data = InfiniteListData<SafePost, HomePostsResources>;
const scope = { viewerId: 'viewer', language: 'ko' };
const key = homePostsKey(scope);
const item = (id: string, authorId = 'author') =>
  ({ id, authorId, reactionCount: 0 }) as SafePost;
function data(...pages: SafePost[][]): Data {
  return {
    pages: pages.map((items, index) => ({
      items,
      nextCursor: `cursor-${index + 1}`,
      resources: {
        filesById: {},
        linkPreviewsById: {},
        codeHtmlsByPostId: {},
        paywallsByPostId: {},
        lockedPaywallsByPostId: {},
      },
      fetchedAt: 100 + index,
    })),
    pageParams: pages.map((_, index) => (index ? `cursor-${index}` : null)),
  };
}
function setup(t: TestContext) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  setListSession(client, scope);
  t.after(() => client.clear());
  const read = (queryKey: QueryKey = key) => client.getQueryData<Data>(queryKey)!;
  const ids = (queryKey: QueryKey = key) =>
    read(queryKey).pages.flatMap((page) => page.items.map((post) => post.id));
  return { client, read, ids };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function started() {
  for (let turn = 0; turn < 8; turn++) await Promise.resolve();
}

it('deletes from every viewer post cache across pages/languages and preserves pagination metadata', async (t) => {
  const { client, read, ids } = setup(t);
  const otherLanguage = homePostsKey({ ...scope, language: 'en' });
  const detail = postDetailKey(scope, 'deleted');
  const preview = ['lists', 'posts', scope, { postId: 'deleted', preview: true }];
  const otherViewer = homePostsKey({ ...scope, viewerId: 'someone-else' });
  client.setQueryData(
    key,
    data([item('deleted'), item('keep')], [item('later'), item('deleted')]),
  );
  for (const queryKey of [otherLanguage, detail, preview, otherViewer])
    client.setQueryData(queryKey, data([item('deleted')]));
  const before = read();
  const privateBefore = read(otherViewer);
  await removePostFromCaches(client, scope.viewerId, 'deleted');
  assert.deepEqual(ids(), ['keep', 'later']);
  for (const queryKey of [otherLanguage, detail, preview])
    assert.deepEqual(ids(queryKey), []);
  assert.equal(read(otherViewer), privateBefore);
  assert.equal(read().pageParams, before.pageParams);
  read().pages.forEach((page, index) => {
    assert.equal(page.resources, before.pages[index].resources);
    assert.equal(page.nextCursor, before.pages[index].nextCursor);
    assert.equal(page.fetchedAt, before.pages[index].fetchedAt);
  });
});

it('blocking removes all author feed rows while preserving details, previews, opted-out feeds and other viewers', async (t) => {
  const { client, ids, read } = setup(t);
  const popular = ['lists', 'posts', scope, { orderBy: 'popular' }];
  const detail = postDetailKey(scope, 'blocked');
  const preview = ['lists', 'posts', scope, { postId: 'blocked', preview: true }];
  const profile = [
    'lists',
    'posts',
    scope,
    { authorId: 'author', excludeBlockedUsers: false },
  ];
  const otherViewer = homePostsKey({ ...scope, viewerId: 'someone-else' });
  client.setQueryData(
    key,
    data([item('blocked'), item('keep', 'other')], [item('also-blocked')]),
  );
  client.setQueryData(popular, data([item('popular-blocked')]));
  const preserved = [detail, preview, profile, otherViewer];
  for (const queryKey of preserved)
    client.setQueryData(queryKey, data([item('blocked')]));
  const before = preserved.map(read);
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'author');
  assert.deepEqual(ids(), ['keep']);
  assert.deepEqual(ids(popular), []);
  preserved.forEach((queryKey, index) => assert.equal(read(queryKey), before[index]));
});

it('cancels an active stale fetch before removing author rows and ignores its late response', async (t) => {
  const { client, ids } = setup(t);
  client.setQueryData(key, data([item('blocked'), item('keep', 'other')]));
  const pending = deferred<Data>();
  let signal!: AbortSignal;
  const observer = new QueryObserver(client, {
    queryKey: key,
    staleTime: Infinity,
    queryFn: (context) => {
      signal = context.signal;
      return pending.promise;
    },
  });
  const unsubscribe = observer.subscribe(() => undefined);
  t.after(unsubscribe);
  const fetching = observer.refetch();
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'author');
  assert.equal(signal.aborted, true);
  assert.deepEqual(ids(), ['keep']);
  pending.resolve(data([item('blocked'), item('late-blocked')]));
  await fetching;
  await started();
  assert.deepEqual(ids(), ['keep']);
});

it('does not restore deleted or blocked rows when an older optimistic reaction fails', async (t) => {
  const { client, ids } = setup(t);
  client.setQueryData(
    key,
    data([item('deleted', 'other'), item('blocked'), item('keep', 'other')]),
  );
  const actions = createListCacheActions<SafePost>(client, { queryKey: key });
  const first = deferred<void>();
  const second = deferred<void>();
  const deleting = actions.optimistic(
    { type: 'update', id: 'deleted', update: { reactionCount: 1 } },
    () => first.promise,
  );
  const blocking = actions.optimistic(
    { type: 'update', id: 'blocked', update: { reactionCount: 1 } },
    () => second.promise,
  );
  await started();
  await Promise.all([
    removePostFromCaches(client, scope.viewerId, 'deleted'),
    removeBlockedAuthorFromFeeds(client, scope.viewerId, 'author'),
  ]);
  assert.deepEqual(ids(), ['keep']);
  first.reject(new Error('reaction failed'));
  second.reject(new Error('reaction failed'));
  await Promise.all([assert.rejects(deleting), assert.rejects(blocking)]);
  assert.deepEqual(ids(), ['keep']);
});

it('ignores stale request generations and same-key caches replaced during cancellation', async (t) => {
  const { client, read } = setup(t);
  const generation = getListSession(client).generation;
  const cancel = client.cancelQueries.bind(client);
  let reset = false;
  t.mock.method(
    client,
    'cancelQueries',
    async (...args: Parameters<typeof client.cancelQueries>) => {
      const result = cancel(...args);
      if (!reset) {
        reset = true;
        resetListSession(client, false);
        setListSession(client, scope);
        client.setQueryData(key, data([item('deleted'), item('blocked')]));
      }
      return result;
    },
  );
  client.setQueryData(key, data([item('deleted')]));
  await removePostFromCaches(client, scope.viewerId, 'deleted', generation);
  const fresh = read();
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'author', generation);
  assert.equal(read(), fresh);
  assert.deepEqual(
    fresh.pages[0].items.map((post) => post.id),
    ['deleted', 'blocked'],
  );
});

it('editing evicts stale detail/preview data and invalidates feeds without removing rows or seeding private content', async (t) => {
  const { client, read, ids } = setup(t);
  const detail = postDetailKey(scope, 'edited');
  const preview = ['lists', 'posts', scope, { postId: 'edited', preview: true }];
  const otherDetail = postDetailKey(scope, 'other');
  const otherViewer = postDetailKey({ ...scope, viewerId: 'someone-else' }, 'edited');
  for (const queryKey of [key, detail, preview, otherDetail, otherViewer])
    client.setQueryData(queryKey, data([item('edited')]));
  const before = read();
  await invalidateEditedPost(
    client,
    scope.viewerId,
    'edited',
    getListSession(client).generation,
  );
  assert.equal(client.getQueryData(detail), undefined);
  assert.equal(client.getQueryData(preview), undefined);
  assert.ok(client.getQueryData(otherDetail));
  assert.ok(client.getQueryData(otherViewer));
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
  assert.equal(read(), before);
  assert.deepEqual(ids(), ['edited']);
});

it('an edit completion from an old account session cannot evict new detail data', async (t) => {
  const { client } = setup(t);
  const generation = getListSession(client).generation;
  resetListSession(client, false);
  setListSession(client, scope);
  const detail = postDetailKey(scope, 'edited');
  client.setQueryData(detail, data([item('edited')]));
  await invalidateEditedPost(client, scope.viewerId, 'edited', generation);
  assert.ok(client.getQueryData(detail));
  assert.equal(client.getQueryState(detail)?.isInvalidated, false);
});
