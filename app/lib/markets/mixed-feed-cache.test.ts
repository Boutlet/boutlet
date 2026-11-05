import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';
import {
  getListSession,
  resetListSession,
  setListSession,
} from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import {
  invalidateEditedPost,
  removeBlockedAuthorFromFeeds,
  removePostFromCaches,
} from '~/lib/posts/actions/post-actions-cache';
import { getPostBookmarkState } from '~/lib/posts/bookmarks/bookmark-state';
import { getPostBookmarksStore } from '~/lib/posts/bookmarks/post-bookmarks-cache';
import { getPostCommentsStore } from '~/lib/posts/comments/post-comments-cache';
import { homePostsKey, type HomePostsResources } from '~/lib/posts/home-posts.types';
import {
  createHomePostsActions,
  refreshCachedPostFiles,
} from '~/lib/posts/home-posts-cache';
import { createPaywallContentActions } from '~/lib/posts/paywall-content';
import { getPostReactionsStore } from '~/lib/posts/reactions/post-reactions-cache';
import { updateBlockedUsersCache } from '~/lib/users/blocked-users-cache';

import {
  marketMixedKey,
  type MarketMixedPage,
  type MarketMixedStory,
} from './mixed-feed.types';

type MixedData = { pages: MarketMixedPage[]; pageParams: (string | null)[] };
type PostData = InfiniteListData<SafePost, HomePostsResources>;
const scope = { viewerId: 'viewer', language: 'ko' };
const rawKey = homePostsKey(scope);
const mixedKey = marketMixedKey(scope, 'BTC');
const resources = (): HomePostsResources => ({
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
});
const post = (id: string, authorId = 'author'): SafePost =>
  ({
    id,
    authorId,
    title: id,
    publishedAt: '2026-11-05T00:00:00Z',
    reactionCount: 0,
    reactionSummary: { total: 0, byKind: {}, myKinds: [] },
    bookmarks: [],
    bookmarkCount: 2,
    commentCount: 3,
  }) as SafePost;
const story = (value: SafePost): MarketMixedStory => ({
  id: `post:${value.id}`,
  kind: 'post',
  publishedAt: value.publishedAt,
  post: value,
});
const news = (id: string): MarketMixedStory => ({
  id: `news:${id}`,
  kind: 'news',
  publishedAt: '2026-11-05T01:00:00Z',
  news: { id, title: id } as Extract<MarketMixedStory, { kind: 'news' }>['news'],
});
function mixed(...pages: MarketMixedStory[][]): MixedData {
  return {
    pages: pages.map((items, index) => ({
      items,
      nextCursor: index === pages.length - 1 ? null : 'opaque-snapshot-cursor',
      resources: resources(),
      fetchedAt: 123,
      snapshotId: 'frozen-snapshot',
      expiresAt: 999_999,
    })),
    pageParams: pages.map((_, index) => (index === 0 ? null : 'opaque-snapshot-cursor')),
  };
}
function raw(...pages: SafePost[][]): PostData {
  return {
    pages: mixed(...pages.map((items) => items.map(story))).pages.map((page, index) => ({
      ...page,
      items: pages[index],
    })),
    pageParams: pages.map((_, index) => (index === 0 ? null : 'raw-cursor')),
  };
}
function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Value>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function setup(t: TestContext) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  setListSession(client, scope);
  t.after(() => {
    resetListSession(client, false);
    client.clear();
  });
  client.setQueryData(rawKey, raw([post('first')], [post('later')]));
  client.setQueryData(
    mixedKey,
    mixed([news('first'), story(post('first'))], [story(post('later')), news('last')]),
  );
  const read = () => client.getQueryData<MixedData>(mixedKey)!;
  const posts = () =>
    read().pages.flatMap((page) =>
      page.items.flatMap((item) => (item.kind === 'post' ? [item.post] : [])),
    );
  const rawPosts = () =>
    client.getQueryData<PostData>(rawKey)!.pages.flatMap((page) => page.items);
  return {
    client,
    read,
    posts,
    rawPosts,
    actions: createHomePostsActions(client, scope),
  };
}

it('keeps mixed snapshot membership/order, news and metadata through the SafePost action API', async (t) => {
  const { client, read, posts, rawPosts, actions } = setup(t);
  const before = read();
  const otherLanguage = marketMixedKey({ ...scope, language: 'en' }, 'BTC');
  client.setQueryData(otherLanguage, before);
  await actions.insert(post('new'));
  assert.equal(rawPosts()[0].id, 'new');
  assert.deepEqual(
    posts().map((item) => item.id),
    ['first', 'later'],
  );
  await actions.insert({ ...post('later'), title: 'upserted' });
  assert.equal(posts()[1].title, 'upserted');
  await actions.update('later', (value) => ({
    ...value,
    id: 'illegal-change',
    reactionCount: value.reactionCount + 1,
  }));
  assert.equal(posts()[1].id, 'later');
  await actions.replace('first', { ...post('first'), title: 'replaced' });
  assert.equal(posts()[0].title, 'replaced');
  // An absent temporary ID cannot remove a real post already in this snapshot.
  await actions.replace('absent', post('later'));
  assert.deepEqual(
    posts().map((item) => item.id),
    ['first', 'later'],
  );
  assert.equal(posts()[1].reactionCount, 1);
  await actions.remove('first');
  assert.deepEqual(
    read().pages.flatMap((page) => page.items.map((item) => item.id)),
    ['news:first', 'post:later', 'news:last'],
  );
  assert.equal(read().pages[0].items[0], before.pages[0].items[0]);
  assert.equal(read().pages[1].items[1], before.pages[1].items[1]);
  assert.equal(read().pageParams, before.pageParams);
  read().pages.forEach((page, index) => {
    assert.equal(page.nextCursor, before.pages[index].nextCursor);
    assert.equal(page.snapshotId, before.pages[index].snapshotId);
    assert.equal(page.expiresAt, before.pages[index].expiresAt);
    assert.equal(page.resources, before.pages[index].resources);
  });
  assert.equal(client.getQueryData(otherLanguage), before);
  assert.equal(client.getQueriesData({ queryKey: ['lists', 'market-mixed'] }).length, 2);
});

it('exposes post-shaped mixed cache views so author discovery sees mixed-only posts', async (t) => {
  const { client, actions, posts, read } = setup(t);
  client.setQueryData(
    mixedKey,
    mixed([news('only'), story(post('mixed-only')), story(post('keep', 'other'))]),
  );
  const views = actions.getData();
  const view = views.find(([key]) => key[1] === 'market-mixed')![1]!;
  assert.deepEqual(
    view.pages[0].items.map((item) => [item.id, item.authorId]),
    [
      ['mixed-only', 'author'],
      ['keep', 'other'],
    ],
  );
  assert.equal('kind' in view.pages[0].items[0], false);
  await removeBlockedAuthorFromFeeds(client, scope.viewerId, 'author');
  assert.deepEqual(
    posts().map((item) => item.id),
    ['keep'],
  );
  assert.deepEqual(
    read().pages[0].items.map((item) => item.id),
    ['news:only', 'post:keep'],
  );
});

it('runs one request after both cache layers are visible and reconciles it once', async (t) => {
  const { actions, posts, rawPosts } = setup(t);
  let requests = 0;
  let reconciliations = 0;
  const result = await actions.optimistic(
    { type: 'update', id: 'first', update: { reactionCount: 1 } },
    async () => {
      requests++;
      assert.equal(posts()[0].reactionCount, 1);
      assert.equal(rawPosts()[0].reactionCount, 1);
      return 10;
    },
    {
      reconcile: (reactionCount) => {
        reconciliations++;
        return {
          type: 'replace',
          id: 'first',
          item: { ...post('first'), reactionCount },
        };
      },
    },
  );
  assert.equal(result, 10);
  assert.equal(requests, 1);
  assert.equal(reconciliations, 1);
  assert.equal(posts()[0].reactionCount, 10);
  assert.equal(rawPosts()[0].reactionCount, 10);
});

it('retains later successful edits and deletions when overlapping optimistic requests fail', async (t) => {
  const { client, actions, posts, rawPosts } = setup(t);
  const earlier = deferred<void>();
  const older = actions.optimistic(
    {
      type: 'update',
      id: 'first',
      update: (value) => ({ ...value, reactionCount: value.reactionCount + 1 }),
    },
    () => earlier.promise,
  );
  const later = deferred<void>();
  const newer = createHomePostsActions(client, scope).optimistic(
    {
      type: 'update',
      id: 'first',
      update: (value) => ({ ...value, reactionCount: value.reactionCount + 2 }),
    },
    () => later.promise,
  );
  await setImmediate();
  assert.equal(posts()[0].reactionCount, 3);
  later.resolve();
  await newer;
  await actions.update('first', { title: 'saved edit' });
  await removePostFromCaches(client, scope.viewerId, 'later');
  earlier.reject(new Error('older request failed'));
  await assert.rejects(older, /older request failed/);
  for (const items of [posts(), rawPosts()]) {
    assert.deepEqual(
      items.map((item) => item.id),
      ['first'],
    );
    assert.equal(items[0].title, 'saved edit');
    assert.equal(items[0].reactionCount, 2);
  }
});

it('never resurrects mixed caches or overwrites newly seeded same-key data after logout', async (t) => {
  const { client, actions, read } = setup(t);
  const response = deferred<SafePost>();
  const mutation = actions.optimistic(
    { type: 'update', id: 'first', update: { title: 'old session' } },
    () => response.promise,
    { reconcile: (item) => ({ type: 'replace', id: 'first', item }) },
  );
  await setImmediate();
  resetListSession(client, false);
  setListSession(client, scope);
  client.setQueryData(mixedKey, mixed([news('fresh'), story(post('fresh'))]));
  const fresh = read();
  response.resolve(post('first'));
  await mutation;
  assert.equal(read(), fresh);
  assert.equal(client.getQueryData(rawKey), undefined);
});

it('keeps incoming snapshot pages through a rollback without applying a wrapped updater twice', async (t) => {
  const { client, actions, read, posts } = setup(t);
  const response = deferred<void>();
  const mutation = actions.optimistic(
    {
      type: 'update',
      id: 'first',
      update: (value) => ({ ...value, reactionCount: value.reactionCount + 1 }),
    },
    () => response.promise,
  );
  await setImmediate();
  const before = read();
  const incoming = mixed([news('incoming'), story(post('incoming'))]).pages[0];
  client.setQueryData(mixedKey, {
    ...before,
    pages: [...before.pages, incoming],
    pageParams: [...before.pageParams, 'incoming-cursor'],
  });
  assert.equal(posts()[0].reactionCount, 1);
  response.reject(new Error('failed edit'));
  await assert.rejects(mutation);
  assert.deepEqual(
    posts().map((item) => item.id),
    ['first', 'later', 'incoming'],
  );
  assert.equal(posts()[0].reactionCount, 0);
  assert.equal(read().pages[2].items[0], incoming.items[0]);
  assert.equal(read().pages[2].snapshotId, before.pages[0].snapshotId);
  assert.deepEqual(read().pageParams, [
    null,
    'opaque-snapshot-cursor',
    'incoming-cursor',
  ]);
});

it('does not attach an old mutation to caches replaced while cancellation yields', async (t) => {
  const { client, actions, read } = setup(t);
  const cancellation = deferred<void>();
  t.mock.method(client, 'cancelQueries', () => cancellation.promise);
  const mutation = actions.optimistic(
    { type: 'remove', id: 'first' },
    async () => undefined,
  );
  resetListSession(client, false);
  setListSession(client, scope);
  client.setQueryData(mixedKey, mixed([story(post('first'))]));
  const fresh = read();
  cancellation.resolve();
  await mutation;
  assert.equal(read(), fresh);
});

it('merges refreshed files into both namespaces during an optimistic layer and retains them on rollback', async (t) => {
  const { client, actions, read, posts, rawPosts } = setup(t);
  const before = read();
  const other = marketMixedKey({ ...scope, language: 'en' }, 'BTC');
  client.setQueryData(other, before);
  const response = deferred<void>();
  const mutation = actions.optimistic(
    { type: 'update', id: 'first', update: { title: 'optimistic' } },
    () => response.promise,
  );
  await setImmediate();
  const renewed = {
    id: 'image',
    mimeType: 'image/png',
    publicUrl: null,
    renderCache: { original: { url: 'https://media.test/renewed' } },
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      filesById: { image: renewed },
      meta: { scope, fetchedAt: 456 },
    }),
  );
  await Promise.all([
    refreshCachedPostFiles(client, scope, 'first'),
    refreshCachedPostFiles(client, scope, 'first'),
  ]);
  assert.equal(fetch.mock.callCount(), 1);
  response.reject(new Error('failed edit'));
  await assert.rejects(mutation);
  assert.equal(posts()[0].title, 'first');
  assert.equal(rawPosts()[0].title, 'first');
  for (const data of [read(), client.getQueryData<PostData>(rawKey)!]) {
    for (const page of data.pages)
      assert.deepEqual(page.resources.filesById.image, renewed);
  }
  assert.equal(read().pages[0].snapshotId, 'frozen-snapshot');
  assert.equal(read().pages[0].items[0], before.pages[0].items[0]);
  assert.equal(client.getQueryData(other), before);
});

it('ignores late file refreshes after a reset even when the mixed cache is reseeded', async (t) => {
  const { client, read } = setup(t);
  const response = deferred<Response>();
  t.mock.method(globalThis, 'fetch', () => response.promise);
  const request = refreshCachedPostFiles(client, scope, 'first').catch(() => undefined);
  const removedQuery = client.getQueryCache().find({
    queryKey: ['lists', 'post-files', scope, 'first'],
    exact: true,
  });
  t.after(() => removedQuery?.destroy());
  resetListSession(client, false);
  setListSession(client, scope);
  client.setQueryData(mixedKey, mixed([story(post('fresh'))]));
  const fresh = read();
  response.resolve(
    Response.json({ filesById: { image: { id: 'old' } }, meta: { scope } }),
  );
  await request;
  assert.equal(read(), fresh);
});

it('reaction, bookmark and comment stores synchronize mixed posts across viewer languages with one request each', async (t) => {
  const { client, read, posts } = setup(t);
  const alternate = marketMixedKey({ ...scope, language: 'en' }, 'ETH');
  const other = marketMixedKey({ ...scope, viewerId: 'other' }, 'BTC');
  client.setQueryData(alternate, read());
  client.setQueryData(other, read());
  const otherBefore = client.getQueryData(other);
  const requests: { url: string; resolve: (response: Response) => void }[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    (url: string) => new Promise<Response>((resolve) => requests.push({ url, resolve })),
  );
  getPostReactionsStore(client, scope).toggle(
    'first',
    post('first').reactionSummary!,
    'LIKE',
  );
  await setImmediate();
  assert.equal(requests.length, 1);
  assert.equal(posts()[0].reactionCount, 1);
  requests[0].resolve(
    Response.json({
      postId: 'first',
      viewerId: scope.viewerId,
      summary: { total: 1, byKind: { LIKE: 1 }, myKinds: ['LIKE'] },
    }),
  );
  await setImmediate();
  const bookmark = getPostBookmarksStore(client, scope);
  bookmark.toggle('first', getPostBookmarkState(posts()[0], scope.viewerId));
  await setImmediate();
  assert.equal(requests.length, 2);
  assert.equal(posts()[0].bookmarkCount, 3);
  requests[1].resolve(Response.json({ bookmarked: true }));
  await setImmediate();
  const comments = getPostCommentsStore(client, scope, 'first');
  const comment = comments.create({ content: 'test comment' });
  await setImmediate();
  assert.equal(requests.length, 3);
  assert.equal(posts()[0].commentCount, 4);
  requests[2].resolve(Response.json({}, { status: 500 }));
  await comment;
  assert.equal(posts()[0].commentCount, 3);
  const alternatePost = client
    .getQueryData<MixedData>(alternate)!
    .pages[0].items.find((item) => item.kind === 'post');
  assert.equal(alternatePost?.kind === 'post' && alternatePost.post.bookmarkCount, 3);
  assert.equal(client.getQueryData(other), otherBefore);
});

it('edit/unblock invalidation includes mixed feeds while preserving other viewers', async (t) => {
  const { client, read } = setup(t);
  const otherKey = marketMixedKey({ ...scope, viewerId: 'other' }, 'BTC');
  client.setQueryData(otherKey, read());
  const before = read();
  const generation = getListSession(client).generation;
  await invalidateEditedPost(client, scope.viewerId, 'first', generation);
  assert.equal(read(), before);
  assert.equal(client.getQueryState(mixedKey)?.isInvalidated, true);
  assert.equal(client.getQueryState(otherKey)?.isInvalidated, false);
  await updateBlockedUsersCache(client, scope.viewerId, generation, 'author');
  assert.equal(client.getQueryData(mixedKey), undefined);
  assert.ok(client.getQueryData(otherKey));
});

it('paywall resources merge into matching mixed posts without changing news or the snapshot', async (t) => {
  const { client, read } = setup(t);
  const before = read();
  const actions = createPaywallContentActions(client, scope, {
    postId: 'first',
    key: 'chapter',
  });
  assert.equal(
    await actions.merge({
      paywallsByKey: {
        chapter: { id: 'chapter', key: 'chapter', postId: 'first' } as DraftBundlePaywall,
      },
      filesById: {},
      codeHtmlsById: { paid: '<code>unlocked</code>' },
    }),
    true,
  );
  assert.equal(read().pages[0].resources.paywallsByPostId.first.chapter.id, 'chapter');
  assert.equal(read().pages[0].items, before.pages[0].items);
  assert.equal(read().pages[0].snapshotId, before.pages[0].snapshotId);
  assert.equal(read().pages[1], before.pages[1]);
});
