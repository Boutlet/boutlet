import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  tickerAssetKey,
  tickerIsStale,
  tickerSparkline,
  tickerVenueKey,
} from './ticker-model';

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
