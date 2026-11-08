import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';

import {
  selectTickerVenues,
  tickerAssetKey,
  tickerIsStale,
  tickerSparkline,
  tickerVenueKey,
} from './ticker-model';

test('venue summary keeps native quote prices and uses one liquid market per exchange', () => {
  const rates = { 'USD-KRW': { rate: 1400, updatedAt: '', exchange: 'fixture' } };
  const rows = [
    {
      market: 'okx:AED',
      exchange: 'okx',
      quote: 'AED',
      lastPrice: 280000,
      volumeQuote24h: 1000000,
    },
    {
      market: 'okx:AUD',
      exchange: 'okx',
      quote: 'AUD',
      lastPrice: 110000,
      volumeQuote24h: 1000000,
    },
    {
      market: 'okx:BRL',
      exchange: 'okx',
      quote: 'BRL',
      lastPrice: 420000,
      volumeQuote24h: 1000000,
    },
    {
      market: 'coinbase:USD',
      exchange: 'coinbase',
      quote: 'USD',
      lastPrice: 70000,
      volumeQuote24h: 10000,
    },
    {
      market: 'coinbase:KRW',
      exchange: 'coinbase',
      quote: 'KRW',
      lastPrice: 98000000,
      volumeQuote24h: 10000,
    },
    {
      market: 'upbit:KRW',
      exchange: 'upbit',
      quote: 'KRW',
      lastPrice: 99000000,
      volumeQuote24h: 10000000,
    },
  ] as CryptoTicker[];
  const result = selectTickerVenues(rows, 'KRW', rates);
  assert.deepEqual(
    result.map(({ market, lastPrice, quote }) => ({ market, lastPrice, quote })),
    [
      { market: 'upbit:KRW', lastPrice: 99000000, quote: 'KRW' },
      { market: 'coinbase:USD', lastPrice: 70000, quote: 'USD' },
      { market: 'okx:AED', lastPrice: 280000, quote: 'AED' },
    ],
  );
  assert.equal(selectTickerVenues(rows, 'JPY', {}).length, 3);
});

test('all currency priorities apply to the widget and details with up to three available exchanges', () => {
  const priorities = {
    KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
    JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
    USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
  };
  const rates = {
    'USD-KRW': { rate: 1400, updatedAt: '', exchange: 'fixture' },
    'USD-JPY': { rate: 150, updatedAt: '', exchange: 'fixture' },
  };
  const rows = [...priorities.USD].reverse().map((exchange, index) => ({
    exchange,
    market: `${exchange}:USD`,
    quote: 'USD',
    lastPrice: 70000,
    volumeQuote24h: 10000 - index * 1000,
  })) as CryptoTicker[];
  const unchanged = structuredClone(rows);
  for (const [currency, priority] of Object.entries(priorities)) {
    // Removing preceding exchanges also verifies every fallback position, not only the top three.
    for (let start = 0; start < priority.length; start++) {
      const available = rows.filter((row) =>
        priority.slice(start).includes(row.exchange),
      );
      assert.deepEqual(
        selectTickerVenues(available, currency, rates).map((row) => row.exchange),
        priority.slice(start, start + 3),
      );
      assert.deepEqual(
        selectTickerVenues(available, currency, {}).map((row) => row.exchange),
        priority.slice(start, start + 3),
        'FX outages must not hide native prices or change exchange priorities',
      );
    }
  }
  assert.deepEqual(rows, unchanged);
});

test('native quotes remain available without FX and invalid prices or missing quote units are omitted', () => {
  const quotes = ['KRW', 'JPY', 'USD', 'USDT', 'USDC'];
  for (const quote of quotes) {
    const input = [
      { market: `coinbase:${quote}`, exchange: 'coinbase', quote, lastPrice: 81.2345 },
      { market: 'upbit:zero', exchange: 'upbit', quote: 'KRW', lastPrice: 0 },
      { market: 'upbit:nan', exchange: 'upbit', quote: 'KRW', lastPrice: NaN },
      { market: 'upbit:infinite', exchange: 'upbit', quote: 'KRW', lastPrice: Infinity },
      { market: 'upbit:negative', exchange: 'upbit', quote: 'KRW', lastPrice: -1 },
      { market: 'upbit:no-unit', exchange: 'upbit', quote: '', lastPrice: 100 },
    ] as CryptoTicker[];
    const [venue] = selectTickerVenues(input, 'JPY', {});
    assert.equal(selectTickerVenues(input, 'JPY', {}).length, 1);
    assert.equal(venue.lastPrice, 81.2345);
    assert.equal(venue.quote, quote);
  }
});

test('price cache separates same-symbol assets and venue quotes', () => {
  assert.notDeepEqual(
    tickerAssetKey('bitcoin', 'BTC'),
    tickerAssetKey('bitcoin-other', 'BTC'),
  );
  assert.notDeepEqual(tickerAssetKey('bitcoin', 'BTC'), tickerVenueKey('bitcoin', 'BTC'));
});
test('hourly sparkline rejects missing, stale and invalid values; sorts and deduplicates time', () => {
  const now = Date.parse('2026-11-03T12:00:00Z');
  assert.equal(tickerSparkline(null, now), null);
  const graph = tickerSparkline(
    [
      { pointAt: '2026-11-03T11:00:00Z', price: 3 },
      { pointAt: '2026-11-03T10:00:00Z', price: 1 },
      { pointAt: '2026-11-03T11:00:00Z', price: 2 },
      { pointAt: '2026-11-01T12:00:00Z', price: 999 },
      { pointAt: '2026-11-03T13:00:00Z', price: 999 },
      { pointAt: '2026-11-03T09:00:00Z', price: NaN },
      { pointAt: 'invalid', price: 1 },
    ],
    now,
  );
  assert.equal(graph, '0.00,32.00 300.00,4.00');
  assert.equal(
    tickerSparkline([{ pointAt: '2026-11-03T11:00:00Z', price: 1 }], now),
    null,
  );
  assert.equal(
    tickerSparkline(
      [
        { pointAt: '2026-11-03T11:00:00Z', price: 1 },
        { pointAt: '2026-11-03T12:00:00Z', price: 1 },
      ],
      now,
    ),
    '0.00,18.00 300.00,18.00',
  );
});
test('freshness uses aggregation time, not when the browser downloaded a cached result', () => {
  const now = Date.parse('2026-11-03T12:00:00Z');
  assert.equal(tickerIsStale('2026-11-03T11:59:00Z', now), false);
  assert.equal(tickerIsStale('2026-11-03T11:00:00Z', now), true);
  assert.equal(tickerIsStale(undefined, now), true);
});
