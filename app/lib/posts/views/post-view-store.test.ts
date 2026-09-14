import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { PostViewStore } from './post-view-store';
import type { PostViewsResponse } from './post-views.api';
import { ViewLedger } from './view-ledger';

type Dependencies = ConstructorParameters<typeof PostViewStore>[0];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function response(postIds: string[], viewCount = 1): PostViewsResponse {
  return {
    visitorScope: 'visitor-test',
    results: postIds.map((postId) => ({ postId, status: 'counted', viewCount })),
  };
}

function createStore(t: TestContext, dependencies: Partial<Dependencies> = {}) {
  const claimed = new Set<string>();
  const sent: { postIds: string[]; signal: AbortSignal; keepalive?: boolean }[] = [];
  const marked: { postId: string; until: number }[] = [];
  const store = new PostViewStore({
    claim: (postId) => {
      if (claimed.has(postId)) return false;
      claimed.add(postId);
      return true;
    },
    mark: (postId, until) => {
      marked.push({ postId, until });
    },
    send: async (postIds, signal, keepalive) => {
      sent.push({ postIds, signal, keepalive });
      return response(postIds);
    },
    ...dependencies,
  });
  t.after(() => store.reset());
  return { store, sent, marked };
}

describe('post view optimistic projection', () => {
  it('increments a first visible impression synchronously before any server response', async (t) => {
    const pending = deferred<PostViewsResponse>();
    let sends = 0;
    const { store } = createStore(t, {
      send: () => {
        sends += 1;
        return pending.promise;
      },
    });
    const displayed: number[] = [];
    const unsubscribe = store.subscribe('post-a', () =>
      displayed.push(store.getCount('post-a', 0)),
    );
    t.after(unsubscribe);

    assert.equal(store.expose('post-a', 0), true);
    assert.equal(store.getCount('post-a', 0), 1);
    assert.deepEqual(displayed, [1]);
    assert.equal(sends, 0);
    const flushing = store.flush();
    assert.equal(sends, 1);
    assert.equal(store.getCount('post-a', 0), 1);
    pending.resolve(response(['post-a']));
    await flushing;
    assert.equal(store.getCount('post-a', 0), 1);
  });

  it('does not increment or enqueue a view when the browser already claimed it', async (t) => {
    const { store, sent } = createStore(t);
    assert.equal(store.expose('post-a', 40), true);
    assert.equal(store.expose('post-a', 40), false);
    assert.equal(store.getCount('post-a', 40), 41);
    await store.flush();
    assert.deepEqual(
      sent.map((call) => call.postIds),
      [['post-a']],
    );
    assert.equal(store.expose('post-a', 45), false);
    assert.equal(store.getCount('post-a', 45), 45);
    await store.flush();
    assert.equal(sent.length, 1);
  });

  it('uses a fixed optimistic target so refetch and acknowledgment never double-add', async (t) => {
    const pending = deferred<PostViewsResponse>();
    const { store } = createStore(t, { send: () => pending.promise });
    store.expose('post-a', 100);
    assert.equal(store.getCount('post-a', 100), 101);
    const flushing = store.flush();
    store.receive('post-a', 101);
    assert.equal(store.getCount('post-a', 101), 101);
    store.receive('post-a', 110);
    assert.equal(store.getCount('post-a', 110), 110);
    pending.resolve(response(['post-a'], 101));
    await flushing;
    assert.equal(store.getCount('post-a', 90), 110);
    store.receive('post-a', 99);
    assert.equal(store.getCount('post-a', 99), 110);
  });

  it('keeps the local floor on duplicate or ignored results and records server dedupe deadlines', async (t) => {
    const until = Date.now() + 60_000;
    const { store, marked } = createStore(t, {
      send: async () => ({
        visitorScope: 'visitor-test',
        results: [
          { postId: 'duplicate', status: 'duplicate', viewCount: 7, dedupeUntil: until },
          { postId: 'ignored', status: 'ignored' },
        ],
      }),
    });
    store.expose('duplicate', 7);
    store.expose('ignored', 0);
    await store.flush();
    assert.equal(store.getCount('duplicate', 7), 8);
    assert.equal(store.getCount('ignored', 0), 1);
    assert.deepEqual(marked, [{ postId: 'duplicate', until }]);
  });

  it('restores only dedupe history in a fresh document and displays the raw server count', (t) => {
    const persisted = new Map<string, string>();
    const storage = {
      getItem: (key: string) => persisted.get(key) ?? null,
      setItem: (key: string, value: string) => {
        persisted.set(key, value);
      },
    };
    const ledger = new ViewLedger(storage);
    const { store } = createStore(t, {
      claim: (postId) => ledger.claim(postId),
      mark: (id, until) => ledger.mark(id, until),
    });
    store.expose('post-a', 40);
    assert.equal(store.getCount('post-a', 40), 41);
    store.reset();

    const freshLedger = new ViewLedger(storage);
    const { store: freshStore, sent } = createStore(t, {
      claim: (postId) => freshLedger.claim(postId),
      mark: (id, until) => freshLedger.mark(id, until),
    });
    assert.equal(freshStore.getCount('post-a', 40), 40);
    assert.equal(freshStore.expose('post-a', 40), false);
    assert.equal(freshStore.getCount('post-a', 40), 40);
    assert.equal(sent.length, 0);
  });
});

describe('post view delivery lifecycle', () => {
  it('bounds a large offline burst without losing the latest visible projection', async (t) => {
    const { store, sent } = createStore(t);
    for (let index = 0; index < 2_001; index += 1) {
      assert.equal(store.expose(`post-${index}`, 0), true);
    }
    assert.equal(store.getCount('post-2000', 0), 1);
    for (let index = 0; index < 30; index += 1) await store.flush();
    const delivered = sent.flatMap((call) => call.postIds);
    assert.equal(delivered.length, 500);
    assert.ok(sent.every((call) => call.postIds.length <= 20));
    assert.ok(delivered.includes('post-2000'));
    assert.equal(store.getCount('post-2000', 0), 1);
  });

  it('sends no more than 20 unique post ids per batch', async (t) => {
    const { store, sent } = createStore(t);
    for (let index = 0; index < 45; index += 1) {
      store.expose(`post-${index}`, 0);
      store.expose(`post-${index}`, 0);
    }
    await store.flush();
    await store.flush();
    await store.flush();
    await store.flush();
    assert.deepEqual(
      sent.map((call) => call.postIds.length),
      [20, 20, 5],
    );
    assert.equal(new Set(sent.flatMap((call) => call.postIds)).size, 45);
  });

  it('does not start a concurrent request while a batch is in flight', async (t) => {
    const pending = deferred<PostViewsResponse>();
    const requests: string[][] = [];
    const { store } = createStore(t, {
      send: (postIds) => {
        requests.push(postIds);
        return requests.length === 1
          ? pending.promise
          : Promise.resolve(response(postIds));
      },
    });
    store.expose('post-a', 0);
    const first = store.flush();
    store.expose('post-b', 0);
    await store.flush();
    assert.deepEqual(requests, [['post-a']]);
    pending.resolve(response(['post-a']));
    await first;
    await store.flush();
    assert.deepEqual(requests, [['post-a'], ['post-b']]);
  });

  it('aborts reset requests and ignores a late acknowledgment from the previous document', async (t) => {
    const pending = deferred<PostViewsResponse>();
    let activeSignal: AbortSignal | undefined;
    const { store, marked } = createStore(t, {
      send: (_, signal) => {
        activeSignal = signal;
        return pending.promise;
      },
    });
    store.expose('post-a', 0);
    const flushing = store.flush();
    store.reset();
    assert.equal(activeSignal?.aborted, true);
    assert.equal(store.getCount('post-a', 0), 0);
    store.receive('post-a', 3);
    pending.resolve({
      visitorScope: 'old-visitor',
      results: [
        {
          postId: 'post-a',
          status: 'counted',
          viewCount: 999,
          dedupeUntil: Date.now() + 60_000,
        },
      ],
    });
    await flushing;
    assert.equal(store.getCount('post-a', 0), 3);
    assert.deepEqual(marked, []);
  });

  it('round-trips an initialized visitor cookie once before recording views', async (t) => {
    let sends = 0;
    const { store } = createStore(t, {
      send: async (ids) => {
        sends += 1;
        return sends === 1
          ? { visitorScope: 'visitor-new', sessionInitialized: true, results: [] }
          : response(ids, 8);
      },
    });
    store.expose('post-a', 7);
    await store.flush();
    assert.equal(sends, 2);
    assert.equal(store.getCount('post-a', 7), 8);
  });

  it('bounds failures to three retries without increasing the optimistic floor again', async (t) => {
    let now = 1_000;
    let sends = 0;
    const { store } = createStore(t, {
      now: () => now,
      send: async () => {
        sends += 1;
        throw new Error('offline');
      },
    });
    store.expose('post-a', 0);
    await store.flush();
    await store.flush();
    assert.equal(sends, 1);
    for (const delay of [500, 1_000, 2_000]) {
      now += delay;
      await store.flush();
    }
    assert.equal(sends, 4);
    assert.equal(store.getCount('post-a', 0), 1);
    now += 60_000;
    await store.flush();
    assert.equal(sends, 4);
  });

  it('does not enqueue retries after a failed keepalive delivery', async (t) => {
    let sends = 0;
    const { store } = createStore(t, {
      send: async (_ids, _signal, keepalive) => {
        assert.equal(keepalive, true);
        sends += 1;
        throw new Error('page is closing');
      },
    });
    store.expose('post-a', 0);
    await store.flush(true);
    await store.flush();
    assert.equal(sends, 1);
    assert.equal(store.getCount('post-a', 0), 1);
  });
});
