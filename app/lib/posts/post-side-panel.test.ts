import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fetchPostListPage } from './home-posts.api';
import {
  AUTHOR_POSTS_LIMIT,
  authorOtherPostsFilter,
  RELATED_POSTS_LIMIT,
  relatedPostsFilter,
  selectOtherPosts,
  SIDE_PANEL_ISSUES_FILTER,
} from './post-side-panel';

for (const currentIndex of [0, 2, -1]) {
  test(`related posts retain recommendation order when the current post is at index ${currentIndex}`, () => {
    const posts = Array.from({ length: 4 }, (_, index) => ({
      id: index === currentIndex ? 'current' : `post-${index}`,
      title: `Title ${index}`,
    }));
    const original = structuredClone(posts);
    const selected = selectOtherPosts(posts, 'current', RELATED_POSTS_LIMIT);
    assert.deepEqual(selected, posts.filter((post) => post.id !== 'current').slice(0, 3));
    assert.equal(selected.length, 3);
    assert.strictEqual(selected[0], posts[currentIndex === 0 ? 1 : 0]);
    assert.deepEqual(posts, original);
  });
}

test('duplicate candidates never displace distinct posts or repeat the current post', () => {
  const posts = [
    { id: 'current' },
    { id: 'first', title: 'Original' },
    { id: 'first', title: 'Duplicate' },
    { id: 'current' },
    { id: 'second' },
    { id: 'third' },
  ];
  assert.deepEqual(selectOtherPosts(posts, 'current', AUTHOR_POSTS_LIMIT), [
    posts[1],
    posts[4],
    posts[5],
  ]);
});

test('empty or short lists remain short after excluding the current post', () => {
  assert.deepEqual(selectOtherPosts([], 'current', RELATED_POSTS_LIMIT), []);
  assert.deepEqual(
    selectOtherPosts([{ id: 'current' }], 'current', RELATED_POSTS_LIMIT),
    [],
  );
  assert.deepEqual(
    selectOtherPosts(
      [{ id: 'current' }, { id: 'only-other' }],
      'current',
      RELATED_POSTS_LIMIT,
    ),
    [{ id: 'only-other' }],
  );
  assert.deepEqual(selectOtherPosts([{ id: 'other' }], 'current', 0), []);
});

test('side panel queries use weekly related posts, latest author posts and three-day issues without a date cutoff', async (t) => {
  const scope = { viewerId: 'viewer', language: 'ko' };
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, _init?: RequestInit) =>
      Response.json({ items: [], cursor: null, meta: { scope, fetchedAt: Date.now() } }),
  );
  await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    relatedPostsFilter('channel-1'),
  );
  await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    authorOtherPostsFilter('author-1'),
  );
  await fetchPostListPage(
    scope,
    null,
    new AbortController().signal,
    SIDE_PANEL_ISSUES_FILTER,
  );
  const requests = fetch.mock.calls.map((call) => ({
    params: new URL(String(call.arguments[0]), 'https://test.invalid').searchParams,
    options: call.arguments[1],
  }));
  assert.deepEqual(Object.fromEntries(requests[0].params), {
    channelId: 'channel-1',
    orderBy: 'weekly-engagement-desc',
    limit: '4',
    excludeBlockedUsers: 'true',
  });
  assert.deepEqual(Object.fromEntries(requests[1].params), {
    authorId: 'author-1',
    orderBy: 'desc',
    limit: '4',
    excludeBlockedUsers: 'true',
  });
  assert.deepEqual(Object.fromEntries(requests[2].params), {
    orderBy: 'three-day-engagement-desc',
    limit: '5',
    excludeBlockedUsers: 'true',
  });
  for (const { options } of requests) {
    assert.equal(options?.credentials, 'include');
    assert.equal(
      new Headers(options?.headers).get('X-Boutlet-List-Scope'),
      JSON.stringify(scope),
    );
  }
});
