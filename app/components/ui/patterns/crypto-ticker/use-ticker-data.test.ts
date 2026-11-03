import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import {
  tickerAssetQueryOptions,
  TickerLoadError,
  tickerVenueQueryOptions,
} from './use-ticker-data';

test('many copies of a visible asset share one request and reuse the minute cache', async () => {
  const client = new QueryClient();
  const original = globalThis.fetch;
  const requests: URL[] = [];
  globalThis.fetch = async (url) => {
    requests.push(new URL(String(url), 'https://boutlet.test'));
    await new Promise((resolve) => setTimeout(resolve, 5));
    return Response.json({ slug: 'bitcoin', symbol: 'BTC', miniChart24h: [] });
  };
  try {
    const options = tickerAssetQueryOptions('bitcoin', 'BTC');
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.fetchQuery(options)),
    );
    assert.equal(results.length, 6);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].searchParams.get('assetSlug'), 'bitcoin');
    assert.equal(requests[0].searchParams.get('withMiniChart24h'), 'true');
    await client.fetchQuery(options);
    assert.equal(requests.length, 1);
  } finally {
    client.clear();
    globalThis.fetch = original;
  }
});
test('a same-symbol wrong asset never populates the requested asset cache', async () => {
  const client = new QueryClient();
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ slug: 'other-bitcoin', symbol: 'BTC' });
  try {
    const options = tickerAssetQueryOptions('bitcoin', 'BTC');
    await assert.rejects(
      client.fetchQuery(options),
      (error) => error instanceof TickerLoadError && error.status === 404,
    );
    assert.equal(client.getQueryData(options.queryKey), undefined);
  } finally {
    client.clear();
    globalThis.fetch = original;
  }
});
test('venue request uses the symbol without assetSlug, is shared and bounded, and filters invalid trades', async () => {
  const client = new QueryClient();
  const original = globalThis.fetch;
  let request: URL | undefined;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    request = new URL(String(url), 'https://boutlet.test');
    return Response.json({
      items: [
        { market: 'coinbase:spot:BTC-USD', base: 'BTC', lastPrice: 100, quote: 'USD' },
        { market: 'coinbase:spot:ETH-USD', base: 'ETH', lastPrice: 2, quote: 'USD' },
        { market: 'kraken:spot:BTC-USD', base: 'BTC', lastPrice: 0, quote: 'USD' },
        {
          market: 'binance:perpetual:BTC-USDT',
          base: 'BTC',
          lastPrice: 100,
          quote: 'USDT',
        },
        { market: 'coinbase:spot:BTC-USDT', base: 'BTC', lastPrice: 100, quote: 'USDT' },
      ],
    });
  };
  try {
    const options = tickerVenueQueryOptions('bitcoin', 'BTC');
    const [rows, detailsRows] = await Promise.all([
      client.fetchQuery(options),
      client.fetchQuery(options),
    ]);
    assert.deepEqual(rows, detailsRows);
    assert.deepEqual(
      rows.map((row) => row.market),
      ['coinbase:spot:BTC-USD'],
    );
    assert.equal(request?.searchParams.has('assetSlug'), false);
    assert.equal(request?.searchParams.get('bases'), 'BTC');
    assert.equal(request?.searchParams.get('type'), 'spot');
    // The Server query parser decodes the values encoded by shared formatQuery.
    assert.deepEqual(request?.searchParams.getAll('markets').map(decodeURIComponent), [
      'upbit:spot:BTC-KRW',
      'bithumb:spot:BTC-KRW',
      'coinbase:spot:BTC-USD',
      'binance:spot:BTC-USDT',
      'kraken:spot:BTC-USD',
      'okx:spot:BTC-USDT',
      'bitbank:spot:BTC-JPY',
    ]);
    assert.equal(request?.searchParams.get('limit'), '10');
    await client.fetchQuery(options);
    assert.equal(calls, 1);
  } finally {
    client.clear();
    globalThis.fetch = original;
  }
});
