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

for (const walletProvider of [undefined, 'metamask'] as const) {
  test(`challenge sends ${walletProvider ?? 'legacy'} provider metadata without changing the signing response`, async (t) => {
    const args = {
      address: `0x${'a'.repeat(40)}`,
      caip: 'eip155:1',
      ...(walletProvider ? { walletProvider } : {}),
    };
    const typed = {
      domain: { name: 'Boutlet', version: '1', chainId: 1 },
      primaryType: 'WalletLink',
      types: { WalletLink: [{ name: 'wallet', type: 'address' }] },
      message: { wallet: args.address, nonce: 'nonce' },
    };
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      assert.equal(url, '/api/accounts/challenge');
      assert.equal(init.credentials, 'include');
      assert.deepEqual(JSON.parse(String(init.body)), args);
      return Response.json(typed);
    });
    const result = await accountsChallenge(args);
    assert.equal(result.ok, true);
    assert.deepEqual(result.data, typed);
  });
}

for (const walletProvider of [undefined, null, 'metamask'] as const) {
  test(`verify accepts ${String(walletProvider)} provider metadata and posts only the nonce and signature`, async (t) => {
    const args = { nonce: 'nonce', signature: `0x${'a'.repeat(130)}` };
    const linked = {
      id: 'linked',
      address: `0x${'a'.repeat(40)}`,
      caip: 'eip155:1',
      isPrimary: false,
      verifiedAt: '2026-10-05T00:00:00.000Z',
      ...(walletProvider === undefined ? {} : { walletProvider }),
    };
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      assert.equal(url, '/api/accounts/verify');
      assert.deepEqual(JSON.parse(String(init.body)), args);
      return Response.json(linked);
    });
    const result = await accountsVerify(args);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.walletProvider, walletProvider);
      assert.deepEqual(result.data, linked);
    }
  });
}
