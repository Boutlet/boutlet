import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cryptoBySymbolApi, cryptoListApi } from './crypto.api';
import { cryptoTickersApi } from './crypto-tickers.api';

test('crypto requests preserve selected identity, small search, chart flag and cancellation', async () => {
  const previous = globalThis.fetch;
  const calls: Array<{ url: URL; options: RequestInit }> = [];
  globalThis.fetch = (async (input: string, options: RequestInit) => {
    calls.push({ url: new URL(input, 'https://boutlet.test'), options });
    return Response.json({ items: [] });
  }) as typeof fetch;
  const signal = new AbortController().signal;
  try {
    await cryptoListApi({ keyword: '비트코인', compact: true, limit: 10 }, signal);
    await cryptoBySymbolApi(
      'BTC',
      { assetSlug: 'bitcoin', withMiniChart24h: true },
      signal,
    );
    await cryptoTickersApi({ assetSlug: 'bitcoin', bases: ['BTC'], limit: 3 }, signal);
    await cryptoBySymbolApi('ETH'); // Existing one-argument callers remain valid.
    // Server's shared query parser performs the second decode used by formatQuery.
    assert.equal(
      decodeURIComponent(calls[0].url.searchParams.get('keyword')!),
      '비트코인',
    );
    assert.equal(calls[0].url.searchParams.get('compact'), 'true');
    assert.equal(calls[1].url.pathname, '/api/data-hub/crypto/BTC');
    assert.equal(calls[1].url.searchParams.get('assetSlug'), 'bitcoin');
    assert.equal(calls[1].url.searchParams.get('withMiniChart24h'), 'true');
    assert.equal(calls[2].url.searchParams.get('limit'), '3');
    assert.equal(calls[2].url.searchParams.get('assetSlug'), 'bitcoin');
    assert.equal(calls[3].url.pathname, '/api/data-hub/crypto/ETH');
    for (const call of calls.slice(0, 3)) {
      assert.equal(call.options.signal, signal);
      assert.equal(call.options.credentials, 'include');
    }
  } finally {
    globalThis.fetch = previous;
  }
});
