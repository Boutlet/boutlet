import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { POST_VIEW_LEDGER_KEY, POST_VIEW_WINDOW_MS, ViewLedger } from './view-ledger';

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(POST_VIEW_LEDGER_KEY, initial);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe('browser impression dedupe ledger', () => {
  it('shares synchronous claims between instances using the same storage', () => {
    const storage = memoryStorage();
    const first = new ViewLedger(storage, () => 1_000);
    const second = new ViewLedger(storage, () => 1_000);
    assert.equal(first.claim('post-a'), true);
    assert.equal(first.claim('post-a'), false);
    assert.equal(second.claim('post-a'), false);
    assert.equal(second.claim('post-b'), true);
    assert.equal(first.claim('post-b'), false);
    assert.equal(new ViewLedger(storage, () => 1_000).claim('post-b'), false);
  });

  it('expires at the dedupe deadline without extending it on duplicate claims', () => {
    let now = 10_000;
    const storage = memoryStorage();
    const ledger = new ViewLedger(storage, () => now);
    assert.equal(ledger.claim('post-a'), true);
    const original = storage.getItem(POST_VIEW_LEDGER_KEY);
    now += POST_VIEW_WINDOW_MS - 1;
    assert.equal(ledger.claim('post-a'), false);
    assert.equal(storage.getItem(POST_VIEW_LEDGER_KEY), original);
    now += 1;
    assert.equal(ledger.claim('post-a'), true);
    assert.notEqual(storage.getItem(POST_VIEW_LEDGER_KEY), original);
  });

  it("does not overwrite another tab's newer claims when marking a server acknowledgment", () => {
    const now = 1_000;
    const storage = memoryStorage();
    const first = new ViewLedger(storage, () => now);
    const second = new ViewLedger(storage, () => now);
    first.claim('post-a');
    second.claim('post-b');
    first.mark('post-a', now + 60_000);
    const fresh = new ViewLedger(storage, () => now);
    assert.equal(fresh.claim('post-b'), false);
  });

  it('ignores corrupt or malformed persisted rows and accepts valid recent claims', () => {
    const now = 1_000;
    for (const raw of ['invalid JSON', '{"post-a": "forever"}', 'null']) {
      const ledger = new ViewLedger(memoryStorage(raw), () => now);
      assert.equal(ledger.claim('post-a'), true);
      assert.equal(ledger.claim('post-a'), false);
    }
    const ledger = new ViewLedger(
      memoryStorage(
        JSON.stringify([
          ['valid', now + 1_000],
          ['expired', now],
          ['forever', now + POST_VIEW_WINDOW_MS * 2],
          ['bad/type', now + 1_000],
          ['string-time', '2000'],
          [17, now + 1_000],
          null,
        ]),
      ),
      () => now,
    );
    assert.equal(ledger.claim('valid'), false);
    assert.equal(ledger.claim('expired'), true);
    assert.equal(ledger.claim('forever'), true);
    assert.equal(ledger.claim('string-time'), true);
  });

  it('keeps in-memory dedupe when reading or writing storage is blocked', () => {
    let now = 1_000;
    const ledger = new ViewLedger(
      {
        getItem: () => {
          throw new Error('Storage blocked');
        },
        setItem: () => {
          throw new Error('Storage blocked');
        },
      },
      () => now,
    );
    assert.equal(ledger.claim('post-a'), true);
    assert.equal(ledger.claim('post-a'), false);
    ledger.mark('post-b', now + 60_000);
    assert.equal(ledger.claim('post-b'), false);
    now += POST_VIEW_WINDOW_MS;
    assert.equal(ledger.claim('post-a'), true);
  });

  it('clamps server deadlines and ignores non-finite or expired updates', () => {
    const now = 1_000;
    const storage = memoryStorage();
    const ledger = new ViewLedger(storage, () => now);
    ledger.mark('future', now + POST_VIEW_WINDOW_MS * 10);
    for (const [id, until] of [
      ['nan', NaN],
      ['infinite', Infinity],
      ['expired', now - 1],
    ] as const) {
      ledger.mark(id, until);
    }
    assert.deepEqual(JSON.parse(storage.getItem(POST_VIEW_LEDGER_KEY)!), [
      ['future', now + POST_VIEW_WINDOW_MS],
    ]);
  });

  it('bounds persisted history and keeps the most recent unexpired deadlines', () => {
    const now = 1_000;
    const storage = memoryStorage(
      JSON.stringify(
        Array.from({ length: 2_100 }, (_, index) => [`post-${index}`, now + index + 1]),
      ),
    );
    const ledger = new ViewLedger(storage, () => now);
    assert.equal(ledger.claim('new-post'), true);
    const rows = JSON.parse(storage.getItem(POST_VIEW_LEDGER_KEY)!);
    assert.equal(rows.length, 2_000);
    assert.ok(rows.some(([id]: [string, number]) => id === 'new-post'));
    const fresh = new ViewLedger(storage, () => now);
    assert.equal(fresh.claim('post-2099'), false);
    assert.equal(fresh.claim('post-0'), true);
  });
});
