import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import type { News } from '~/lib/warehouse/types/news/news.types';

import { MemoryMixedSnapshotStore } from './mixed-feed-cache';
import {
  createMarketMixedLoader,
  MarketMixedFeedError,
  MIXED_HARD_MS,
  MIXED_IDLE_MS,
  mixedBucket,
  type MixedCandidate,
  type MixedLoadArgs,
  type MixedSnapshot,
  type MixedSourceArgs,
  type MixedSources,
} from './mixed-feed-core';

const day = 86_400_000;
const initialTime = Date.parse('2026-11-05T12:00:00Z');
const post = (id: string, age = 1 / 24): MixedCandidate => ({
  kind: 'post',
  id,
  publishedAt: new Date(initialTime - age * day).toISOString(),
});
const news = (id: string, age = 1 / 24): MixedCandidate => ({
  kind: 'news',
  id,
  publishedAt: new Date(initialTime - age * day).toISOString(),
  news: { id, publishedAt: new Date(initialTime - age * day).toISOString() } as News,
  verifiedAt: initialTime,
});
const emptyResources = (): HomePostsResources => ({
  filesById: {},
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
});

function fixture(
  posts: MixedCandidate[] = [],
  articles: MixedCandidate[] = [],
  batch = 40,
) {
  let time = initialTime;
  const removed = new Set<string>();
  const hydration: string[][] = [];
  const reads: { kind: string; args: MixedSourceArgs }[] = [];
  const fail = { posts: false, news: false, hydrate: false };
  const store = new MemoryMixedSnapshotStore(() => time);
  let saved: MixedSnapshot | null = null;
  const original = store.transaction.bind(store);
  store.transaction = (id, operation) =>
    original(id, async (state, save) =>
      operation(state, async (value) => {
        saved = structuredClone(value);
        await save(value);
      }),
    );
  const source =
    (kind: 'posts' | 'news', rows: MixedCandidate[]) => async (args: MixedSourceArgs) => {
      reads.push({ kind, args });
      if (fail[kind]) throw new Error(`${kind} unavailable`);
      const index = Number(args.cursor ?? 0);
      return {
        items: rows.slice(index, index + batch),
        cursor: index + batch < rows.length ? String(index + batch) : null,
      };
    };
  const sources: MixedSources = {
    posts: source('posts', posts),
    news: source('news', articles),
    async hydrateNews(items) {
      return items.filter((item) => !removed.has(item.id));
    },
    async hydrate(ids) {
      if (fail.hydrate) throw new Error('hydrate unavailable');
      hydration.push([...ids]);
      return {
        items: ids.filter((id) => !removed.has(id)).map((id) => ({ id }) as SafePost),
        nextCursor: null,
        fetchedAt: time,
        resources: emptyResources(),
      };
    },
  };
  const load = createMarketMixedLoader({ store, sources, now: () => time });
  const args: MixedLoadArgs = {
    scope: { viewerId: 'viewer', language: 'en' },
    symbol: 'BTC',
    signal: new AbortController().signal,
  };
  return {
    load,
    args,
    reads,
    fail,
    removed,
    hydration,
    state: () => saved,
    advance: (milliseconds: number) => {
      time += milliseconds;
    },
    now: () => time,
  };
}

it('fills 20 mixed rows with 1:2 ratio, retains buffers and never hydrates unreturned candidates', async () => {
  const f = fixture(
    Array.from({ length: 40 }, (_, index) => post(`p${index}`)),
    Array.from({ length: 80 }, (_, index) => news(`n${index}`)),
  );
  const first = await f.load(f.args);
  assert.equal(first.items.length, 20);
  assert.deepEqual(
    first.items.slice(0, 6).map((item) => item.kind),
    ['post', 'news', 'news', 'post', 'news', 'news'],
  );
  assert.equal(first.items.filter((item) => item.kind === 'post').length, 7);
  assert.equal(
    first.items.every((item) => item.id.startsWith(`${item.kind}:`)),
    true,
  );
  assert.deepEqual(
    f.hydration[0],
    first.items.filter((item) => item.kind === 'post').map((item) => item.post.id),
  );
  const second = await f.load({ ...f.args, cursor: first.nextCursor });
  assert.equal(second.items[0].kind, 'news', 'ratio phase survives a page boundary');
  assert.equal(second.snapshotId, first.snapshotId);
  assert.equal(
    new Set([...first.items, ...second.items].map((item) => item.id)).size,
    40,
  );
  const serialized = JSON.stringify(f.state());
  assert.equal(serialized.includes('filesById'), false);
  assert.equal(serialized.includes('paywallsByPostId'), false);
  assert.ok(f.state()!.posts.buffer.length > 0);
});

it('repeated and concurrent cursor requests return the same immutable manifest and live permissions', async () => {
  const f = fixture(
    Array.from({ length: 40 }, (_, index) => post(`p${index}`)),
    Array.from({ length: 80 }, (_, index) => news(`n${index}`)),
  );
  const first = await f.load(f.args);
  const [a, b] = await Promise.all([
    f.load({ ...f.args, cursor: first.nextCursor }),
    f.load({ ...f.args, cursor: first.nextCursor }),
  ]);
  assert.deepEqual(a.items, b.items);
  assert.equal(a.nextCursor, b.nextCursor);
  assert.equal(f.state()!.pages.length, 2);
  const hidden = a.items.find((item) => item.kind === 'post')!;
  f.removed.add(hidden.id.slice('post:'.length));
  const replay = await f.load({ ...f.args, cursor: first.nextCursor });
  assert.deepEqual(
    replay.items.map((item) => item.id),
    a.items.filter((item) => item.id !== hidden.id).map((item) => item.id),
  );
  assert.equal(replay.nextCursor, a.nextCursor);
  assert.equal(f.state()!.pages.length, 2);
});

it('replays page zero for mutation refresh with the frozen order and current post rights', async () => {
  const f = fixture(
    Array.from({ length: 50 }, (_, index) => post(`p${index}`)),
    Array.from({ length: 50 }, (_, index) => news(`n${index}`)),
  );
  const first = await f.load(f.args);
  assert.equal(first.pageCursor, `mm1.${first.snapshotId}.0`);
  const readCount = f.reads.length;
  const hidden = first.items.find((item) => item.kind === 'post')!;
  f.removed.add(hidden.id.slice('post:'.length));
  const replay = await f.load({ ...f.args, cursor: first.pageCursor });
  assert.equal(replay.snapshotId, first.snapshotId);
  assert.equal(replay.pageCursor, first.pageCursor);
  assert.equal(replay.nextCursor, first.nextCursor);
  assert.deepEqual(
    replay.items.map((item) => item.id),
    first.items.filter((item) => item.id !== hidden.id).map((item) => item.id),
  );
  assert.equal(f.state()!.pages.length, 1);
  assert.equal(f.reads.length, readCount);
});

it('tops up a new page after live rights remove candidates, caching only the returned manifest', async () => {
  const f = fixture(
    Array.from({ length: 80 }, (_, index) => post(`p${index}`)),
    Array.from({ length: 80 }, (_, index) => news(`n${index}`)),
  );
  for (let index = 0; index < 10; index++) f.removed.add(`p${index}`);
  const first = await f.load(f.args);
  assert.equal(first.items.length, 20);
  assert.ok(f.hydration.length > 1);
  assert.deepEqual(
    f.state()!.pages[0].items.map((item) => `${item.kind}:${item.id}`),
    first.items.map((item) => item.id),
  );
  assert.equal(
    first.items.some((item) => item.kind === 'post' && f.removed.has(item.post.id)),
    false,
  );
});

it('omits revalidated hidden news on replay without changing its manifest order and tops up a new page', async () => {
  const f = fixture(
    [],
    Array.from({ length: 80 }, (_, index) => news(`n${index}`)),
  );
  for (let index = 0; index < 10; index++) f.removed.add(`n${index}`);
  const first = await f.load(f.args);
  assert.equal(first.items.length, 20);
  const second = await f.load({ ...f.args, cursor: first.nextCursor });
  assert.equal(second.items.length, 20);
  const hidden = second.items[4].id.slice('news:'.length);
  f.advance(60_001);
  f.removed.add(hidden);
  const replay = await f.load({ ...f.args, cursor: first.nextCursor });
  assert.deepEqual(
    replay.items.map((item) => item.id),
    second.items.filter((item) => item.id !== `news:${hidden}`).map((item) => item.id),
  );
  assert.equal(replay.nextCursor, second.nextCursor);
});

it('does not commit when both sources fail or hydration fails', async () => {
  const f = fixture([post('p')], [news('n')]);
  f.fail.posts = true;
  f.fail.news = true;
  await assert.rejects(
    f.load(f.args),
    (error: MarketMixedFeedError) => error.status === 503,
  );
  assert.equal(f.state(), null);
  f.fail.posts = false;
  f.fail.news = false;
  f.fail.hydrate = true;
  await assert.rejects(
    f.load(f.args),
    (error: MarketMixedFeedError) => error.status === 503,
  );
  assert.equal(f.state(), null);
});

it('deduplicates source batches, preserves namespaced collisions and finishes sparse feeds', async () => {
  const f = fixture(
    [post('same'), post('same'), post('p2', 200)],
    [news('same'), news('same'), news('n2', 15)],
    1,
  );
  const page = await f.load(f.args);
  assert.deepEqual(
    page.items.map((item) => item.id),
    ['post:same', 'news:same', 'news:n2', 'post:p2'],
  );
  assert.equal(page.nextCursor, null);
  assert.ok(f.reads.length < 12, 'large time gaps do not cause empty weekly queries');
});

it('uses half-open exact frozen bounds and bucket boundaries without moving the snapshot', async () => {
  assert.deepEqual(
    [0, 1, 3, 7, 14].map((age) => mixedBucket(initialTime - age * day, initialTime)),
    [0, 1, 2, 3, 4],
  );
  const f = fixture(
    [post('future', -1), post('exact-asof', 0), post('at-lower', 2), post('outside', 3)],
    [news('inside', 1.5)],
  );
  const range = { from: initialTime - 2 * day, to: initialTime };
  const page = await f.load({ ...f.args, range });
  assert.deepEqual(
    page.items.map((item) => item.id),
    ['post:at-lower', 'news:inside'],
  );
  assert.equal(
    f.reads.every(
      (read) =>
        read.args.range.from === range.from &&
        read.args.range.to === initialTime &&
        read.args.asOf === initialTime,
    ),
    true,
  );
});

it('borrows at most two 24–72 hour posts into the recent bucket and never borrows older or out-of-range posts', async () => {
  const f = fixture(
    [post('borrow-a', 1.2), post('borrow-b', 1.3), post('later', 1.4), post('old', 4)],
    Array.from({ length: 9 }, (_, index) => news(`n${index}`)),
  );
  const page = await f.load(f.args);
  assert.equal(page.items[0].id, 'post:borrow-a');
  assert.equal(page.items[3].id, 'post:borrow-b');
  assert.ok(
    page.items.findIndex((item) => item.id === 'post:later') >
      page.items.findIndex((item) => item.id === 'news:n8'),
  );
  const bounded = fixture([post('excluded', 1.2)], [news('n')]);
  const onlyNews = await bounded.load({
    ...bounded.args,
    range: { from: initialTime - day, to: initialTime },
  });
  assert.deepEqual(
    onlyNews.items.map((item) => item.kind),
    ['news'],
  );
});

it('falls back to either exhausted source without treating a failed source as exhausted or committing failed pages', async () => {
  for (const kind of ['posts', 'news'] as const) {
    const f = fixture(
      Array.from({ length: 50 }, (_, index) => post(`p${index}`)),
      Array.from({ length: 50 }, (_, index) => news(`n${index}`)),
      10,
    );
    const first = await f.load(f.args);
    const before = f.state();
    f.fail[kind] = true;
    await assert.rejects(
      f.load({ ...f.args, cursor: first.nextCursor }),
      (error: MarketMixedFeedError) => error.status === 503,
    );
    assert.deepEqual(f.state(), before);
    f.fail[kind] = false;
    const retried = await f.load({ ...f.args, cursor: first.nextCursor });
    assert.equal(retried.items.length, 20);
  }
  const newsOnly = fixture(
    [],
    Array.from({ length: 21 }, (_, index) => news(String(index))),
  );
  assert.equal((await newsOnly.load(newsOnly.args)).items.length, 20);
  const postsOnly = fixture(
    Array.from({ length: 21 }, (_, index) => post(String(index))),
  );
  assert.equal((await postsOnly.load(postsOnly.args)).items.length, 20);
});

it('rejects missing, malformed, skipped, expired and wrong-scope cursors without a fresh restart', async () => {
  const f = fixture(Array.from({ length: 100 }, (_, index) => post(String(index))));
  const first = await f.load(f.args);
  for (const cursor of [
    'bad',
    'mm1.m_missing.1',
    first.nextCursor!.replace(/\.1$/, '.3'),
  ]) {
    await assert.rejects(
      f.load({ ...f.args, cursor }),
      (error: MarketMixedFeedError) => error.status === 409,
    );
  }
  for (const change of [
    { symbol: 'ETH' },
    { scope: { viewerId: 'other', language: 'en' } },
    { scope: { viewerId: 'viewer', language: 'ko' } },
    { range: { from: 1, to: 2 } },
  ])
    await assert.rejects(
      f.load({ ...f.args, ...change, cursor: first.nextCursor }),
      (error: MarketMixedFeedError) => error.status === 409,
    );
  f.advance(MIXED_IDLE_MS - 1);
  const second = await f.load({ ...f.args, cursor: first.nextCursor });
  assert.ok(second.expiresAt > first.expiresAt);
  f.advance(MIXED_IDLE_MS + 1);
  await assert.rejects(
    f.load({ ...f.args, cursor: second.nextCursor }),
    (error: MarketMixedFeedError) => error.status === 409,
  );
  assert.equal(f.state()!.pages.length, 2);
});

it('caps sliding expiration at two hours and aborts before any source or hydration work', async () => {
  const f = fixture(Array.from({ length: 200 }, (_, index) => post(String(index))));
  const first = await f.load(f.args);
  let cursor = first.nextCursor;
  for (let i = 0; i < 4; i++) {
    f.advance(MIXED_IDLE_MS - 1);
    const page = await f.load({ ...f.args, cursor });
    cursor = page.nextCursor;
    assert.ok(page.expiresAt <= initialTime + MIXED_HARD_MS);
  }
  f.advance(5);
  await assert.rejects(
    f.load({ ...f.args, cursor }),
    (error: MarketMixedFeedError) => error.status === 409,
  );
  const aborted = new AbortController();
  aborted.abort();
  const count = f.reads.length;
  await assert.rejects(f.load({ ...f.args, signal: aborted.signal }));
  assert.equal(f.reads.length, count);
});
