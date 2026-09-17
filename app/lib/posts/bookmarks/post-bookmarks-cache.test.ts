/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { InfiniteQueryObserver } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import {
  homePostsKey,
  type HomePostsResources,
  type HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { createHomePostsActions, postListOptions } from '~/lib/posts/home-posts-cache';
import { BOOKMARK_POSTS_FILTER, postListKey } from '~/lib/posts/post-list';
import { createQueryClient } from '~/lib/query-client';

import { getPostBookmarkState } from './bookmark-state';
import { getPostBookmarksStore } from './post-bookmarks-cache';

const scope: HomePostsScope = { viewerId: 'viewer', language: 'ko' };
type Data = InfiniteListData<SafePost, HomePostsResources>;
function setup(t: TestContext, bookmarked = false, viewerId: string | null = 'viewer') {
  const client = createQueryClient();
  t.after(() => {
    resetListSession(client, false);
    client.clear();
  });
  const currentScope = { ...scope, viewerId };
  setListSession(client, currentScope);
  const key = homePostsKey(currentScope);
  const post = {
    id: 'post',
    title: 'original',
    bookmarkCount: 5,
    bookmarks: bookmarked ? [{ userId: viewerId }] : [],
    reactionCount: 2,
  } as SafePost;
  const data: Data = {
    pages: [
      {
        items: [post],
        resources: {
          filesById: {},
          linkPreviewsById: {},
          codeHtmlsByPostId: {},
          paywallsByPostId: {},
          lockedPaywallsByPostId: {},
        },
        nextCursor: null,
        fetchedAt: 0,
      },
    ],
    pageParams: [null],
  };
  client.setQueryData(key, data);
  const requests: { resolve: (response: Response) => void; options?: RequestInit }[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, options?: RequestInit) =>
      new Promise<Response>((resolve) => {
        requests.push({ resolve, options });
      }),
  );
  const initial = getPostBookmarkState(post, viewerId);
  const store = getPostBookmarksStore(client, currentScope);
  return {
    client,
    key,
    data,
    requests,
    initial,
    store,
    read: () => client.getQueryData<Data>(key)!.pages[0].items[0],
    snapshot: () => store.getSnapshot('post', initial),
    answer: (index: number, value: boolean) =>
      requests[index].resolve(Response.json({ bookmarked: value })),
  };
}

describe('optimistic bookmark list integration', () => {
  it('uses only the current viewer bookmark and preserves SSR initial selection', (t) => {
    const { snapshot, read } = setup(t, true);
    assert.equal(snapshot().bookmarked, true);
    assert.equal(getPostBookmarkState(read(), 'another').bookmarked, false);
    assert.equal(getPostBookmarkState(read(), null).bookmarked, false);
  });

  it('projects immediately and updates all viewer presentations without touching another account', async (t) => {
    const { client, store, data, initial, snapshot, read, answer } = setup(t);
    const alternate = { ...scope, language: 'en' };
    const other = { ...scope, viewerId: 'other' };
    client.setQueryData(homePostsKey(alternate), data);
    client.setQueryData(homePostsKey(other), data);
    assert.equal(getPostBookmarksStore(client, alternate), store);
    store.toggle('post', initial);
    assert.equal(snapshot().bookmarked, true);
    assert.equal(snapshot().count, 6);
    await setImmediate();
    assert.deepEqual(read().bookmarks, [{ userId: 'viewer' }]);
    assert.equal(
      client.getQueryData<Data>(homePostsKey(alternate))!.pages[0].items[0].bookmarkCount,
      6,
    );
    assert.equal(
      client.getQueryData<Data>(homePostsKey(other))!.pages[0].items[0].bookmarkCount,
      5,
    );
    answer(0, true);
    await setImmediate();
    assert.equal(read().bookmarkCount, 6);
  });

  it('serializes rapid save/cancel/save while preserving the latest intent', async (t) => {
    const { store, initial, snapshot, requests, answer, read } = setup(t);
    store.toggle('post', initial);
    store.toggle('post', initial);
    store.toggle('post', initial);
    assert.equal(snapshot().bookmarked, true);
    assert.equal(snapshot().count, 6);
    await setImmediate();
    assert.equal(requests.length, 1);
    answer(0, true);
    await setImmediate();
    assert.equal(requests.length, 2);
    assert.equal(requests[1].options?.method, 'DELETE');
    assert.equal(snapshot().bookmarked, true);
    assert.equal(read().bookmarkCount, 6);
    answer(1, false);
    await setImmediate();
    assert.equal(requests.length, 3);
    assert.equal(requests[2].options?.method, 'POST');
    answer(2, true);
    await setImmediate();
    assert.equal(read().bookmarkCount, 6);
    assert.equal(snapshot().count, 6);
  });

  it('rolls back only the failed bookmark, preserving reaction and other post edits', async (t) => {
    const { client, store, initial, requests, read, snapshot } = setup(t);
    store.toggle('post', initial);
    await createHomePostsActions(client, scope).update('post', {
      title: 'edited',
      reactionCount: 7,
    });
    await setImmediate();
    requests[0].resolve(Response.json({}, { status: 503 }));
    await setImmediate();
    assert.equal(snapshot().bookmarked, false);
    assert.equal(snapshot().count, 5);
    assert.match(snapshot().error!, /저장하지 못했어요/);
    assert.equal(read().title, 'edited');
    assert.equal(read().reactionCount, 7);
    assert.equal(read().bookmarkCount, 5);
    assert.deepEqual(read().bookmarks, []);
  });

  it('still sends cancel after an ambiguous save failure, and keeps newer intent', async (t) => {
    const { store, initial, requests, answer, read, snapshot } = setup(t);
    store.toggle('post', initial);
    store.toggle('post', initial);
    await setImmediate();
    requests[0].resolve(Response.json({}, { status: 502 }));
    await setImmediate();
    assert.equal(requests[1].options?.method, 'DELETE');
    assert.equal(snapshot().bookmarked, false);
    answer(1, false);
    await setImmediate();
    assert.equal(read().bookmarkCount, 5);
    assert.equal(snapshot().error, null);
  });

  it('keeps pending and confirmed selection across virtual unmount/remount', async (t) => {
    const { store, initial, snapshot, answer, read } = setup(t);
    const unsubscribe = store.subscribe('post', initial, () => {});
    store.toggle('post', initial);
    unsubscribe();
    store.receive('post', { ...initial });
    assert.equal(snapshot().bookmarked, true);
    await setImmediate();
    answer(0, true);
    await setImmediate();
    store.receive('post', getPostBookmarkState(read(), 'viewer'));
    const detach = store.subscribe('post', initial, () => {});
    assert.equal(snapshot().bookmarked, true);
    assert.equal(snapshot().count, 6);
    detach();
    store.receive('post', { bookmarked: true, count: 10 });
    assert.equal(
      snapshot().count,
      10,
      'fresh loader/list totals replace the local estimate',
    );
  });

  it('aborts account work and prevents late responses from overwriting a reset cache', async (t) => {
    const { client, key, data, store, initial, requests, answer, read } = setup(t);
    store.toggle('post', initial);
    await setImmediate();
    resetListSession(client, false);
    setListSession(client, scope);
    client.setQueryData(key, data);
    assert.equal(requests[0].options?.signal?.aborted, true);
    answer(0, true);
    await setImmediate();
    assert.equal(read().bookmarkCount, 5);
    assert.deepEqual(read().bookmarks, []);
    assert.notEqual(getPostBookmarksStore(client, scope), store);
  });

  it('rolls back a server-detected viewer conflict', async (t) => {
    const { store, initial, requests, snapshot, read } = setup(t);
    store.toggle('post', initial);
    await setImmediate();
    requests[0].resolve(
      Response.json({ code: 'BOOKMARK_VIEWER_CHANGED' }, { status: 409 }),
    );
    await setImmediate();
    assert.equal(snapshot().bookmarked, false);
    assert.match(snapshot().error!, /계정 정보/);
    assert.equal(read().bookmarkCount, 5);
  });

  it('shows a login notice without optimistic or network changes for anonymous visitors', async (t) => {
    const { store, initial, snapshot, requests, read } = setup(t, false, null);
    store.toggle('post', initial);
    assert.equal(snapshot().bookmarked, false);
    assert.match(snapshot().error!, /로그인이 필요해요/);
    await setImmediate();
    assert.equal(requests.length, 0);
    assert.equal(read().bookmarkCount, 5);
  });
});

it('bookmark removal hides the post without losing pagination and restores it on failure', async (t) => {
  const { client, data, store, initial, requests } = setup(t, true);
  const key = postListKey(scope, BOOKMARK_POSTS_FILTER);
  client.setQueryData(key, {
    ...data,
    pages: [{ ...data.pages[0], nextCursor: 'bookmark-cursor' }],
  });
  const visible = () =>
    client
      .getQueryData<Data>(key)!
      .pages.flatMap((page) => page.items)
      .filter((post) => getPostBookmarkState(post, scope.viewerId).bookmarked);
  store.toggle('post', initial);
  await setImmediate();
  assert.equal(visible().length, 0);
  assert.equal(client.getQueryData<Data>(key)!.pages[0].nextCursor, 'bookmark-cursor');
  requests[0].resolve(Response.json({}, { status: 503 }));
  await setImmediate();
  assert.deepEqual(
    visible().map((post) => post.id),
    ['post'],
  );
  assert.equal(client.getQueryState(key)?.isInvalidated, false);
});

it('saving a post refreshes only that viewer bookmark lists, including an empty cached page', async (t) => {
  const { client, data, store, initial, answer, key: homeKey } = setup(t);
  const bookmarkKey = postListKey(scope, BOOKMARK_POSTS_FILTER);
  const otherKey = postListKey({ ...scope, viewerId: 'other' }, BOOKMARK_POSTS_FILTER);
  client.setQueryData(bookmarkKey, { ...data, pages: [{ ...data.pages[0], items: [] }] });
  client.setQueryData(otherKey, data);
  store.toggle('post', initial);
  await setImmediate();
  answer(0, true);
  await setImmediate();
  assert.equal(client.getQueryState(bookmarkKey)?.isInvalidated, true);
  assert.equal(client.getQueryState(otherKey)?.isInvalidated, false);
  assert.equal(client.getQueryState(homeKey)?.isInvalidated, false);
});

it('refreshes the full bookmark total with the list after a successful removal', async (t) => {
  const { client, data, store, initial, requests, answer } = setup(t, true);
  const key = postListKey(scope, BOOKMARK_POSTS_FILTER);
  client.setQueryData<Data>(key, {
    ...data,
    pages: [{ ...data.pages[0], totalCount: 42 }],
  });
  const observer = new InfiniteQueryObserver(
    client,
    postListOptions(client, scope, BOOKMARK_POSTS_FILTER),
  );
  const unsubscribe = observer.subscribe(() => {});
  t.after(() => {
    unsubscribe();
    observer.destroy();
  });
  assert.equal(observer.getCurrentResult().data?.pages[0].totalCount, 42);
  store.toggle('post', initial);
  await setImmediate();
  answer(0, false);
  await setImmediate();
  assert.equal(
    requests.length,
    2,
    'Successful removal refreshes the active bookmark list',
  );
  requests[1].resolve(
    Response.json({
      items: [],
      cursor: null,
      totalCount: 41,
      meta: { scope, fetchedAt: Date.now() },
    }),
  );
  await setImmediate();
  assert.equal(observer.getCurrentResult().data?.pages[0].totalCount, 41);
  assert.deepEqual(observer.getCurrentResult().data?.pages[0].items, []);
});
