import assert from 'node:assert/strict';
import { it } from 'node:test';

import type Redis from 'ioredis';

import {
  BoundedMixedMemory,
  createMixedFeedCache,
  MemoryMixedSnapshotStore,
  mixedCacheNamespace,
} from './mixed-feed-cache';
import { MarketMixedFeedError, type MixedSnapshot } from './mixed-feed-core';

const initial = Date.parse('2026-11-05T12:00:00Z');
function snapshot(id = 'snapshot'): MixedSnapshot {
  return {
    id,
    scopeKey: 'scope',
    asOf: initial,
    createdAt: initial,
    expiresAt: initial + 1_800_000,
    hardExpiresAt: initial + 7_200_000,
    posts: { cursor: null, buffer: [], exhausted: false },
    news: { cursor: null, buffer: [], exhausted: false },
    emitted: [],
    pages: [],
    bucket: 0,
    phase: 0,
    borrowed: 0,
  };
}

class FakeRedis {
  status = 'ready';
  offline = false;
  values = new Map<string, { value: string; expiresAt: number }>();
  async get(key: string) {
    if (this.offline) throw new Error('offline');
    const entry = this.values.get(key);
    return entry && entry.expiresAt > Date.now() ? entry.value : null;
  }
  async set(key: string, value: string, _px: string, ttl: number, nx?: string) {
    if (this.offline) throw new Error('offline');
    const existing = this.values.get(key);
    if (nx && existing && existing.expiresAt > Date.now()) return null;
    this.values.set(key, { value, expiresAt: Date.now() + ttl });
    return 'OK';
  }
  async pttl(key: string) {
    return (this.values.get(key)?.expiresAt ?? 0) - Date.now();
  }
  async eval(script: string, numberOfKeys: number, ...args: (string | number)[]) {
    const [lockKey, ...rest] = args;
    const token = args[numberOfKeys];
    if ((await this.get(String(lockKey))) !== token) return 0;
    if (numberOfKeys === 2) {
      const [key, , value, ttl] = rest;
      await this.set(String(key), String(value), 'PX', Number(ttl));
      return 1;
    }
    if (script.includes('pexpire')) {
      this.values.get(String(lockKey))!.expiresAt = Date.now() + Number(args[2]);
      return 1;
    }
    this.values.delete(String(lockKey));
    return 1;
  }
}

it('candidate caches coalesce concurrent requests, detach objects and expire after 60 seconds', async () => {
  let now = initial;
  let reads = 0;
  const cache = createMixedFeedCache({ now: () => now, redis: null });
  const read = () =>
    cache.readCandidates(['news', 'BTC', 'en'], async () => {
      reads++;
      await Promise.resolve();
      return { items: [{ id: 'n' }] };
    });
  const [a, b] = await Promise.all([read(), read()]);
  assert.equal(reads, 1);
  a.items[0].id = 'changed';
  assert.equal(b.items[0].id, 'n');
  assert.equal((await read()).items[0].id, 'n');
  now += 60_001;
  await read();
  assert.equal(reads, 2);
});

it('an aborted prefetch or navigation waiter never cancels a real shared candidate read', async () => {
  for (const abortedWaiter of ['prefetch', 'navigation']) {
    const cache = createMixedFeedCache({ redis: null });
    const cancelled = new AbortController();
    const active = new AbortController();
    let finish!: (value: { items: string[] }) => void;
    let sharedSignal!: AbortSignal;
    let calls = 0;
    const load = async (signal: AbortSignal) => {
      calls++;
      sharedSignal = signal;
      return new Promise<{ items: string[] }>((resolve) => {
        finish = resolve;
      });
    };
    const speculative = cache.readCandidates([abortedWaiter], load, cancelled.signal);
    const foreground = cache.readCandidates([abortedWaiter], load, active.signal);
    await Promise.resolve();
    await Promise.resolve();
    cancelled.abort(new DOMException('navigation left', 'AbortError'));
    await assert.rejects(speculative, { name: 'AbortError' });
    assert.equal(sharedSignal.aborted, false);
    finish({ items: ['ready'] });
    assert.deepEqual(await foreground, { items: ['ready'] });
    assert.deepEqual(await cache.readCandidates([abortedWaiter], load, active.signal), {
      items: ['ready'],
    });
    assert.equal(calls, 1);
  }
});

it('memory fallback is bounded by entry count, bytes and TTL', () => {
  let now = initial;
  const memory = new BoundedMixedMemory<unknown>(2, 100, () => now);
  memory.set('a', { value: 1 }, now + 5);
  memory.set('b', { value: 2 }, now + 5);
  memory.get('a');
  memory.set('c', { value: 3 }, now + 5);
  assert.equal(memory.get('b'), null);
  assert.equal(memory.size, 2);
  assert.equal(memory.set('large', 'x'.repeat(200), now + 5), false);
  now += 6;
  assert.equal(memory.get('a'), null);
  assert.equal(memory.get('c'), null);
});

it('an existing snapshot capacity limit requests a fresh head instead of a permanent retry', async () => {
  const store = new MemoryMixedSnapshotStore(() => initial);
  const state = snapshot();
  state.pages = [{ items: [], hasMore: true }];
  await store.create(state);
  await assert.rejects(
    store.transaction(state.id, async (saved, save) => {
      saved!.emitted = ['x'.repeat(4 * 1024 * 1024)];
      await save(saved!);
    }),
    (error: MarketMixedFeedError) => error.status === 409,
  );
  const stillSaved = await store.transaction(state.id, async (saved) => saved);
  assert.equal(
    stillSaved!.emitted.length,
    0,
    'the oversized retry never partially commits',
  );
});

it('Redis snapshot locking serializes different process caches and commits only owned locks', async () => {
  const redis = new FakeRedis();
  const a = createMixedFeedCache({ redis: redis as unknown as Redis });
  const b = createMixedFeedCache({ redis: redis as unknown as Redis });
  const created = await a.store.create({
    ...snapshot(),
    expiresAt: Date.now() + 100_000,
  });
  assert.ok(created.id.startsWith('r_'));
  const increment = (cache: typeof a) =>
    cache.store.transaction(created.id, async (state, save) => {
      assert.ok(state);
      const before = state.phase;
      await new Promise((resolve) => setTimeout(resolve, 5));
      state.phase = before + 1;
      await save(state);
    });
  await Promise.all([increment(a), increment(b)]);
  const result = await a.store.transaction(created.id, async (state) => state!.phase);
  assert.equal(result, 2);
  await assert.rejects(
    a.store.transaction(created.id, async (state, save) => {
      const lockKey = [...redis.values.keys()].find((key) => key.endsWith(':lock'))!;
      redis.values.delete(lockKey);
      await save(state!);
    }),
    (error: MarketMixedFeedError) => error.status === 503,
  );
});

it('Redis outages permit new bounded-memory snapshots but never restart a shared cursor', async () => {
  const redis = new FakeRedis();
  const cache = createMixedFeedCache({ redis: redis as unknown as Redis });
  const shared = await cache.store.create({
    ...snapshot(),
    expiresAt: Date.now() + 100_000,
  });
  redis.offline = true;
  await assert.rejects(
    cache.store.transaction(shared.id, async () => assert.fail('ran without Redis')),
    (error: MarketMixedFeedError) => error.status === 503,
  );
  const local = await cache.store.create({
    ...snapshot('local'),
    expiresAt: Date.now() + 100_000,
  });
  assert.ok(local.id.startsWith('m_'));
  assert.equal(
    await cache.store.transaction(local.id, async (state) => state!.scopeKey),
    'scope',
  );
  const anotherProcess = createMixedFeedCache({ redis: null });
  assert.equal(
    await anotherProcess.store.transaction(local.id, async (state) => state),
    null,
  );
});

it('cache namespaces separate databases and environments without embedding credentials', () => {
  const url = 'postgresql://secret:password@db.example/app?schema=public';
  const base = mixedCacheNamespace({ POSTGRESQL_URL: url, NODE_ENV: 'production' });
  assert.equal(base.includes('secret'), false);
  assert.notEqual(
    base,
    mixedCacheNamespace({
      POSTGRESQL_URL: url.replace('/app', '/staging'),
      NODE_ENV: 'production',
    }),
  );
  assert.notEqual(
    base,
    mixedCacheNamespace({
      POSTGRESQL_URL: url.replace('public', 'preview'),
      NODE_ENV: 'production',
    }),
  );
  assert.notEqual(
    base,
    mixedCacheNamespace({ POSTGRESQL_URL: url, NODE_ENV: 'development' }),
  );
  assert.equal(
    base,
    mixedCacheNamespace({
      POSTGRESQL_URL: url.replace('secret:password', 'other:credential'),
      NODE_ENV: 'production',
    }),
  );
});
