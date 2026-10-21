import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  type CombinedStory,
  mergeMarketStories,
  orderMarketStories,
  readMarketStoryOrder,
  rememberMarketStoryOrder,
} from './market-story-order';

const story = (id: string, day: number): Extract<CombinedStory, { kind: 'post' }> => ({
  id,
  kind: 'post',
  publishedAt: `2026-10-${String(day).padStart(2, '0')}T00:00:00Z`,
  post: { id, publishedAt: `2026-10-${String(day).padStart(2, '0')}T00:00:00Z` } as any,
});
const ids = (stories: readonly CombinedStory[]) => stories.map((item) => item.id);
const sorted = (...stories: CombinedStory[]) =>
  [...stories].sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));

it('sorts all initially available pages chronologically, deduplicating overlapping sources independently', () => {
  const post = (id: string, day: number) => story(id, day).post;
  const news = (id: string, day: number) =>
    ({ id, publishedAt: story(id, day).publishedAt }) as any;
  const stories = mergeMarketStories(
    [{ items: [post('same', 20)] }, { items: [post('p2', 18), post('same', 20)] }],
    [{ items: [news('same', 20)] }],
  );
  assert.deepEqual(ids(stories), ['news:same', 'post:same', 'post:p2']);
});

it('appends new records when source page depths differ, keeping the order after a remount', () => {
  const client = {};
  const initial = sorted(story('p1', 20), story('p2', 18), story('n1', 16));
  rememberMarketStoryOrder(client, 'scope', 'head', initial);
  const candidates = sorted(...initial, story('n2', 19), story('p3', 17));
  const appended = orderMarketStories(
    candidates,
    readMarketStoryOrder(client, 'scope', 'head'),
    false,
  );
  assert.deepEqual(ids(appended), ['p1', 'p2', 'n1', 'n2', 'p3']);
  rememberMarketStoryOrder(client, 'scope', 'head', appended);
  assert.deepEqual(
    orderMarketStories(candidates, readMarketStoryOrder(client, 'scope', 'head'), false),
    appended,
  );
});

it('holds an incomplete batch and keeps its successful partial result stable through retry', () => {
  const client = {};
  const initial = sorted(story('p1', 20), story('n1', 16));
  rememberMarketStoryOrder(client, 'scope', 'head', initial);
  const withPost2 = sorted(...initial, story('p2', 18));
  assert.deepEqual(
    orderMarketStories(withPost2, readMarketStoryOrder(client, 'scope', 'head'), true),
    initial,
  );
  // News page 2 failed, so the successful post page becomes visible.
  const partial = orderMarketStories(
    withPost2,
    readMarketStoryOrder(client, 'scope', 'head'),
    false,
  );
  rememberMarketStoryOrder(client, 'scope', 'head', partial);
  const retried = sorted(...withPost2, story('n2', 19), story('p3', 17));
  const complete = orderMarketStories(
    retried,
    readMarketStoryOrder(client, 'scope', 'head'),
    false,
  );
  assert.deepEqual(ids(complete), ['p1', 'n1', 'p2', 'n2', 'p3']);
});

it('hydrates the newest objects and removes deleted or blocked records during a pending batch', () => {
  const original = [story('p1', 20), story('p2', 18)];
  const edited = {
    ...story('p2', 18),
    post: { ...story('p2', 18).post, title: 'edited' },
  };
  const current = [story('p3', 19), edited];
  const ordered = orderMarketStories(current, ids(original), true);
  assert.deepEqual(ids(ordered), ['p2']);
  assert.equal(ordered[0], edited);
});

it('isolates clients, scopes, and head revisions and expires orders after thirty minutes', () => {
  const client = {};
  rememberMarketStoryOrder(client, 'viewer:BTC', 'head-1', [story('p1', 20)], 100);
  assert.deepEqual(readMarketStoryOrder(client, 'viewer:BTC', 'head-1', 101), ['p1']);
  assert.equal(readMarketStoryOrder({}, 'viewer:BTC', 'head-1', 101), undefined);
  assert.equal(readMarketStoryOrder(client, 'viewer:ETH', 'head-1', 101), undefined);
  assert.equal(readMarketStoryOrder(client, 'viewer:BTC', 'head-2', 101), undefined);
  assert.equal(
    readMarketStoryOrder(client, 'viewer:BTC', 'head-1', 100 + 30 * 60 * 1000),
    undefined,
  );
});

it('keeps only thirty-two recent scope orders', () => {
  const client = {};
  for (let index = 0; index < 33; index += 1)
    rememberMarketStoryOrder(client, `scope-${index}`, 'head', [story('p1', 20)], index);
  assert.equal(readMarketStoryOrder(client, 'scope-0', 'head', 33), undefined);
  assert.deepEqual(readMarketStoryOrder(client, 'scope-32', 'head', 33), ['p1']);
});
