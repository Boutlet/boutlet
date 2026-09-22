import assert from 'node:assert/strict';
import test from 'node:test';

import {
  marketCandleIntervalMs,
  normalizeMarketCandles,
  updateMarketCandles,
} from './candle-updates';

const start = Date.parse('2026-09-21T00:00:00Z');
const hour = 3_600_000;
const candle = {
  timestamp: start,
  open: 100,
  high: 110,
  low: 90,
  close: 105,
  volume: 20,
};

test('candles are ordered, deduplicated, bounded and malformed OHLC rejected', () => {
  const newer = { ...candle, timestamp: start + hour, close: 108 };
  assert.deepEqual(
    normalizeMarketCandles([
      newer,
      candle,
      { ...newer, close: 109 },
      { ...candle, timestamp: start + hour * 2, high: 90 },
    ]),
    [candle, { ...newer, close: 109 }],
  );
  assert.deepEqual(normalizeMarketCandles([newer, candle], 1), [newer]);
  assert.deepEqual(
    normalizeMarketCandles([
      { ...candle, volume: NaN },
      { ...candle, low: -1 },
    ]),
    [],
  );
});

test('live prices update the current candle high/low/close without inventing volume', () => {
  const original = [candle];
  const next = updateMarketCandles(
    original,
    { lastPrice: 120, time: start + 10_000 },
    '1h',
  );
  assert.equal(next.candles[0].high, 120);
  assert.equal(next.candles[0].close, 120);
  assert.equal(next.candles[0].volume, 20);
  assert.equal(original[0].high, 110);
  assert.equal(next.needsRefresh, false);
  assert.equal(
    updateMarketCandles(next.candles, { lastPrice: 120, time: start + 11_000 }, '1h')
      .candles,
    next.candles,
  );
});

test('new candle uses the actual bar boundary and caps history', () => {
  const next = updateMarketCandles(
    [candle],
    { lastPrice: 112, time: start + hour + 15_000 },
    '1h',
    1,
  );
  assert.deepEqual(next.candles, [
    { timestamp: start + hour, open: 112, high: 112, low: 112, close: 112, volume: 0 },
  ]);
});

test('stale ticks are ignored and connection gaps request history instead of synthetic bars', () => {
  const original = [candle];
  assert.equal(
    updateMarketCandles(original, { lastPrice: 80, time: start - 1 }, '1h').candles,
    original,
  );
  const gap = updateMarketCandles(
    original,
    { lastPrice: 120, time: start + hour * 3 },
    '1h',
  );
  assert.equal(gap.needsRefresh, true);
  assert.equal(gap.candles, original);
  assert.equal(marketCandleIntervalMs('1d'), 86_400_000);
  assert.equal(marketCandleIntervalMs('1M'), 0);
});
