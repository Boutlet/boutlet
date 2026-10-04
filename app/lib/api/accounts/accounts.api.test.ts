import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountsChallenge, accountsVerify } from './accounts.api';

const requests = [
  {
    name: 'challenge',
    send: (signal?: AbortSignal) =>
      accountsChallenge({ address: `0x${'a'.repeat(40)}`, caip: 'eip155:1' }, signal),
  },
  {
    name: 'verify',
    send: (signal?: AbortSignal) =>
      accountsVerify({ nonce: 'nonce', signature: `0x${'a'.repeat(130)}` }, signal),
  },
];
for (const request of requests) {
  for (const abortSource of ['timeout', 'caller'] as const) {
    test(`${request.name} combines its 15-second HTTP deadline with ${abortSource} cancellation`, async (t) => {
      const deadline = new AbortController();
      const caller = new AbortController();
      t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
        assert.equal(milliseconds, 15_000);
        return deadline.signal;
      });
      const fetch = t.mock.method(
        globalThis,
        'fetch',
        async (_url: string, init: RequestInit) => {
          assert.ok(init.signal instanceof AbortSignal);
          assert.notEqual(init.signal, caller.signal);
          return await new Promise<Response>((_resolve, reject) => {
            init.signal!.addEventListener('abort', () => reject(init.signal!.reason), {
              once: true,
            });
          });
        },
      );
      const task = request.send(caller.signal);
      if (abortSource === 'timeout')
        deadline.abort(new DOMException('Timed out', 'TimeoutError'));
      else caller.abort(new DOMException('Cancelled', 'AbortError'));
      const result = await task;
      assert.equal(result.ok, false);
      if (result.ok) return;
      assert.equal(
        (result.cause as DOMException).name,
        abortSource === 'timeout' ? 'TimeoutError' : 'AbortError',
      );
      assert.equal(fetch.mock.callCount(), 1);
    });
  }
  test(`${request.name} has a bounded HTTP deadline without a caller signal`, async (t) => {
    const deadline = new AbortController();
    t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
      assert.equal(milliseconds, 15_000);
      return deadline.signal;
    });
    t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
      assert.equal(init.signal, deadline.signal);
      return Response.json({});
    });
    assert.equal((await request.send()).ok, true);
  });
}
