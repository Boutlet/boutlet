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
test('venue request is asset scoped and bounded; missing or invalid last trades are not invented', async () => {
  const client = new QueryClient();
  const original = globalThis.fetch;
  let request: URL | undefined;
  globalThis.fetch = async (url) => {
    request = new URL(String(url), 'https://boutlet.test');
    return Response.json({
      items: [
        { market: 'a', base: 'BTC', lastPrice: 100, quote: 'USD' },
        { market: 'b', base: 'ETH', lastPrice: 2, quote: 'USD' },
        { market: 'c', base: 'BTC', lastPrice: 0, quote: 'USD' },
      ],
    });
  };
  try {
    const rows = await client.fetchQuery(tickerVenueQueryOptions('bitcoin', 'BTC'));
    assert.deepEqual(
      rows.map((row) => row.market),
      ['a'],
    );
    assert.equal(request?.searchParams.get('assetSlug'), 'bitcoin');
    assert.equal(request?.searchParams.get('limit'), '3');
  } finally {
    client.clear();
    globalThis.fetch = original;
  }
});
