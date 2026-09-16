import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { profileValidation, updateProfile } from '~/lib/users/user-profile.api';
import { userProfilePath } from '~/lib/users/user-profile.types';

import { setPostPinned } from './actions/post-actions.api';
import { fetchPostListPage } from './home-posts.api';
import { homePostsKey } from './home-posts.types';
import {
  BOOKMARK_POSTS_FILTER,
  mergePinnedPosts,
  postListKey,
  userPinnedPostsFilter,
  userPostsFilter,
} from './post-list';

const scope = { viewerId: 'alice', language: 'ko' };

test('home keeps its cache key while author, pin, viewer, and language scopes stay isolated', () => {
  assert.deepEqual(postListKey(scope), homePostsKey(scope));
  const client = new QueryClient();
  try {
    const keys = [
      postListKey(scope),
      postListKey(scope, userPostsFilter('alice')),
      postListKey(scope, userPostsFilter('bob')),
      postListKey(scope, userPinnedPostsFilter('alice')),
      postListKey({ ...scope, viewerId: null }, userPostsFilter('alice')),
      postListKey({ ...scope, language: 'en' }, userPostsFilter('alice')),
    ];
    keys.forEach((key, i) => client.setQueryData(key, i));
    assert.equal(client.getQueryCache().getAll().length, keys.length);
    assert.equal(
      client.getQueriesData({
        queryKey: [
          'lists',
          'posts',
          { viewerId: 'alice' },
          { authorId: 'alice', onlyPinned: true },
        ],
      }).length,
      1,
    );
  } finally {
    client.clear();
  }
});

test('old pins lead the feed once, without mutating pages or losing regular order on unpin', () => {
  const normal = [{ id: 'new' }, { id: 'middle' }, { id: 'old' }];
  const pins = [{ id: 'old' }, { id: 'outside-page' }];
  assert.deepEqual(
    mergePinnedPosts(pins, normal).map((p) => p.id),
    ['old', 'outside-page', 'new', 'middle'],
  );
  assert.deepEqual(
    mergePinnedPosts([], normal).map((p) => p.id),
    ['new', 'middle', 'old'],
  );
  assert.deepEqual(
    normal.map((p) => p.id),
    ['new', 'middle', 'old'],
  );
  assert.deepEqual(
    mergePinnedPosts(pins, [...normal, { id: 'new' }]).map((p) => p.id),
    ['old', 'outside-page', 'new', 'middle'],
  );
});

test('user and pinned pages send author filters and preserve opaque cursors and viewer scope', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _init?: RequestInit) =>
      Response.json({ items: [], cursor: null, meta: { scope, fetchedAt: Date.now() } }),
  );
  await fetchPostListPage(
    scope,
    'opaque+/=',
    new AbortController().signal,
    userPostsFilter('alice'),
  );
  await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    userPinnedPostsFilter('alice'),
  );
  const requests = fetch.mock.calls.map((call) => ({
    url: new URL(String(call.arguments[0]), 'https://test.invalid'),
    options: call.arguments[1],
  }));
  for (const { url, options } of requests) {
    assert.equal(url.searchParams.get('authorId'), 'alice');
    assert.equal(url.searchParams.get('excludeBlockedUsers'), 'false');
    assert.equal(options?.credentials, 'include');
    assert.equal(
      new Headers(options?.headers).get('X-Boutlet-List-Scope'),
      JSON.stringify(scope),
    );
  }
  assert.equal(requests[0].url.searchParams.get('cursor'), 'opaque+/=');
  assert.equal(requests[1].url.searchParams.get('onlyPinned'), 'true');
  assert.equal(requests[1].url.searchParams.get('pinScope'), 'user');
  assert.equal(requests[1].url.searchParams.get('limit'), '5');
});

test('pin and unpin use existing server endpoints, user scope, and validate success', async (t) => {
  let pinned = true;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _init?: RequestInit) => Response.json({ pinned }),
  );
  await setPostPinned('post/id', true);
  pinned = false;
  await setPostPinned('post/id', false);
  assert.deepEqual(
    fetch.mock.calls.map((call) => [
      call.arguments[0],
      call.arguments[1]?.method,
      call.arguments[1]?.body,
    ]),
    [
      ['/api/posts/post%2Fid/pins', 'POST', '{"scope":"user"}'],
      ['/api/posts/post%2Fid/pins', 'DELETE', '{"scope":"user"}'],
    ],
  );
  await assert.rejects(setPostPinned('post', true), /응답 형식/);
});

test('pin limit and permission failures never report success', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { message: 'limit', path: 'pinLimit.maximum' } },
      { status: 403 },
    ),
  );
  await assert.rejects(setPostPinned('post', true), /최대 5개/);
});

test('profile edits follow server validation and do not submit invalid names', async (t) => {
  assert.equal(profileValidation('앨리스', '소개'), null);
  for (const name of ['a', '1alice', 'A B', 'ㅎㅇ', 'a'.repeat(21)])
    assert.ok(profileValidation(name, ''));
  assert.ok(profileValidation('Alice', 'a'.repeat(201)));
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      id: 'alice',
      displayName: 'Alice',
      handle: 'alice',
      bio: 'hello',
      currentAvatar: null,
    }),
  );
  await assert.rejects(
    updateProfile(
      'alice',
      { displayName: 'a', bio: '', avatarId: null },
      new AbortController().signal,
    ),
  );
  assert.equal(fetch.mock.callCount(), 0);
  await updateProfile(
    'alice',
    { displayName: ' Alice ', bio: ' hello ', avatarId: null },
    new AbortController().signal,
  );
  assert.equal(fetch.mock.calls[0].arguments[0], '/api/users/alice/profile');
  assert.equal(fetch.mock.calls[0].arguments[1]?.method, 'PUT');
  assert.deepEqual(JSON.parse(String(fetch.mock.calls[0].arguments[1]?.body)), {
    displayName: 'Alice',
    bio: 'hello',
    avatarId: null,
  });
  assert.equal(userProfilePath('@alice'), '/@alice');
});

test('bookmark pagination uses save order, preserves its cursor, and stays isolated from feeds and pins', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _init?: RequestInit) =>
      Response.json({ items: [], cursor: null, meta: { scope, fetchedAt: Date.now() } }),
  );
  await fetchPostListPage(
    scope,
    'bookmark+/=',
    new AbortController().signal,
    BOOKMARK_POSTS_FILTER,
  );
  const [url, options] = fetch.mock.calls[0].arguments;
  const params = new URL(String(url), 'https://test.invalid').searchParams;
  assert.equal(params.get('onlyBookmarked'), 'true');
  assert.equal(params.get('orderBy'), 'latest-bookmark');
  assert.equal(params.get('cursor'), 'bookmark+/=');
  assert.equal(params.has('onlyPinned'), false);
  assert.equal(params.has('authorId'), false);
  assert.equal(options?.credentials, 'include');
  assert.equal(
    new Headers(options?.headers).get('X-Boutlet-List-Scope'),
    JSON.stringify(scope),
  );
  const client = new QueryClient();
  try {
    const keys = [
      postListKey(scope),
      postListKey(scope, BOOKMARK_POSTS_FILTER),
      postListKey(scope, userPinnedPostsFilter('alice')),
      postListKey({ ...scope, viewerId: 'bob' }, BOOKMARK_POSTS_FILTER),
    ];
    keys.forEach((key, i) => client.setQueryData(key, i));
    assert.equal(client.getQueryCache().getAll().length, keys.length);
  } finally {
    client.clear();
  }
});
