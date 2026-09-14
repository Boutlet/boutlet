/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { ReactionKind } from '@prisma/client';

import type { PostReactionsResponse } from './post-reactions.api';
import {
  PostReactionsStore,
  type ReactionStoreDependencies,
} from './post-reactions-store';
import type { ReactionSummary } from './reaction-summary';

const empty: ReactionSummary = { total: 0, byKind: {}, myKinds: [] };
const summary = (kind: ReactionKind, count = 1): ReactionSummary => ({
  total: count,
  byKind: { [kind]: count },
  myKinds: [kind],
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function setup(viewerId: string | null = 'viewer') {
  let now = 0;
  let current = true;
  const requests: {
    signal: AbortSignal;
    change: Parameters<ReactionStoreDependencies['request']>[2];
    result: ReturnType<typeof deferred<PostReactionsResponse>>;
  }[] = [];
  const writes: ReactionSummary[] = [];
  const store = new PostReactionsStore({
    viewerId,
    now: () => now,
    isCurrent: () => current,
    request: async (_id, signal, change) => {
      const result = deferred<PostReactionsResponse>();
      requests.push({ signal, change, result });
      return result.promise;
    },
    optimistic: (_id, _change, request) => request(),
    write: async (_id, value) => {
      writes.push(value);
    },
  });
  return {
    store,
    requests,
    writes,
    advance: () => {
      now += 16_000;
    },
    expire: () => {
      current = false;
      store.reset();
    },
    read: () => store.getSnapshot('post', empty),
    answer: (index: number, value: ReactionSummary) =>
      requests[index].result.resolve({
        postId: 'post',
        viewerId,
        summary: value,
      }),
  };
}

describe('post reaction state', () => {
  it('shows selection and count before a network request resolves', async () => {
    const { store, read, requests, answer } = setup();
    store.toggle('post', empty, 'LIKE');
    assert.deepEqual(read().summary, summary('LIKE'));
    await setImmediate();
    assert.equal(requests.length, 1);
    answer(0, summary('LIKE', 5));
    await setImmediate();
    assert.deepEqual(read().summary, summary('LIKE', 5));
  });

  it('serializes rapid add/remove and never shows the stale add response', async () => {
    const { store, read, requests, answer } = setup();
    store.toggle('post', empty, 'LIKE');
    store.toggle('post', empty, 'LIKE');
    assert.deepEqual(read().summary, empty);
    await setImmediate();
    assert.equal(requests.length, 1);
    answer(0, summary('LIKE'));
    await setImmediate();
    assert.deepEqual(read().summary, empty);
    assert.equal(requests.length, 2);
    assert.equal(requests[1].change?.kind, 'LIKE');
    assert.equal(requests[1].change?.selected, false);
    answer(1, empty);
    await setImmediate();
    assert.deepEqual(read().summary, empty);
  });

  it('rolls back only a failed selection and preserves later intent', async () => {
    const { store, read, requests, answer } = setup();
    store.toggle('post', empty, 'LIKE');
    store.toggle('post', empty, 'LOVE');
    await setImmediate();
    requests[0].result.reject(new Error('network unavailable'));
    await setImmediate();
    assert.deepEqual(read().summary, summary('LOVE'));
    assert.equal(read().error, 'network unavailable');
    assert.equal(requests.length, 2);
    answer(1, summary('LOVE'));
    await setImmediate();
    assert.deepEqual(read().summary, summary('LOVE'));
  });

  it('sends the final remove even if the preceding add response failed ambiguously', async () => {
    const { store, read, requests, answer } = setup();
    store.toggle('post', empty, 'LIKE');
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    requests[0].result.reject(new Error('offline'));
    await setImmediate();
    assert.equal(requests.length, 2);
    assert.equal(requests[1].change?.selected, false);
    answer(1, empty);
    await setImmediate();
    assert.deepEqual(read().summary, empty);
  });

  it('keeps summary across unsubscribe/remount without repeating requests', async () => {
    const { store, requests, answer, read } = setup();
    const unsubscribe = store.subscribe('post', empty, () => {});
    store.toggle('post', empty, 'LIKE');
    unsubscribe();
    await setImmediate();
    answer(0, summary('LIKE', 2));
    await setImmediate();
    assert.deepEqual(read().summary, summary('LIKE', 2));
    assert.equal(requests.length, 1);
  });

  it('refreshes only stale data and does not refetch while a mutation is pending', async () => {
    const { store, requests, advance, answer, writes } = setup();
    store.getSnapshot('post', empty);
    await store.refresh('post', empty);
    assert.equal(requests.length, 0);
    advance();
    const refreshing = store.refresh('post', empty);
    assert.equal(requests.length, 1);
    await store.refresh('post', empty);
    assert.equal(requests.length, 1);
    answer(0, summary('LOVE', 3));
    await refreshing;
    assert.equal(writes.length, 1);
    advance();
    store.toggle('post', empty, 'LIKE');
    await store.refresh('post', empty);
    await setImmediate();
    assert.equal(requests.length, 2);
    answer(1, { total: 4, byKind: { LOVE: 3, LIKE: 1 }, myKinds: ['LIKE', 'LOVE'] });
    await setImmediate();
  });

  it('aborts and ignores a stale refresh when a selection starts', async () => {
    const { store, requests, read, advance, answer, writes } = setup();
    read();
    advance();
    const refreshing = store.refresh('post', empty);
    store.toggle('post', empty, 'LIKE');
    assert.equal(requests[0].signal.aborted, true);
    answer(0, summary('LOVE', 9));
    await refreshing;
    await setImmediate();
    assert.deepEqual(read().summary, summary('LIKE'));
    assert.equal(writes.length, 0);
    answer(1, summary('LIKE'));
    await setImmediate();
  });

  it('allows anonymous reads but never optimistic or network mutations', async () => {
    const { store, requests, read, advance, answer } = setup(null);
    store.toggle('post', empty, 'LIKE');
    assert.deepEqual(read().summary, empty);
    advance();
    const refreshing = store.refresh('post', empty);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].change, undefined);
    answer(0, { total: 1, byKind: { LIKE: 1 }, myKinds: [] });
    await refreshing;
  });

  it('aborts old-account work and discards late acknowledgements after reset', async () => {
    const { store, requests, read, expire, answer } = setup();
    store.toggle('post', empty, 'LIKE');
    await setImmediate();
    expire();
    assert.equal(requests[0].signal.aborted, true);
    answer(0, summary('LIKE', 8));
    await setImmediate();
    assert.deepEqual(read().summary, empty);
  });
});
