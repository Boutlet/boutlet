import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';

import {
  candleIndexAtTime,
  chartPriceDomain,
  chartWindow,
  clusterChartMarkers,
  normalizeChartCandles,
} from './chart-math';

const HOUR = 3_600_000;
const candle = (
  timestamp: number,
  overrides: Partial<CommonCandle> = {},
): CommonCandle => ({
  timestamp,
  open: 100,
  high: 120,
  low: 90,
  close: 110,
  volume: 100,
  ...overrides,
});

test('normalizes out-of-order exchange responses and keeps the newest duplicate update', () => {
  const input = [
    candle(2 * HOUR),
    candle(HOUR),
    candle(2 * HOUR, { close: 115 }),
    candle(3 * HOUR, { high: NaN }),
    candle(4 * HOUR, { low: 105 }),
    candle(5 * HOUR, { volume: -10 }),
  ];
  const original = structuredClone(input);
  const normalized = normalizeChartCandles(input);
  assert.deepEqual(
    normalized.map(({ timestamp }) => timestamp),
    [HOUR, 2 * HOUR, 5 * HOUR],
  );
  assert.equal(normalized[1].close, 115);
  assert.equal(normalized[2].volume, 0);
  assert.deepEqual(input, original);
});

test('binary search handles exact boundaries, missing intervals and outside timestamps', () => {
  const bars = [candle(HOUR), candle(2 * HOUR), candle(4 * HOUR)];
  assert.equal(candleIndexAtTime(bars, HOUR - 1), -1);
  assert.equal(candleIndexAtTime(bars, HOUR), 0);
  assert.equal(candleIndexAtTime(bars, 3 * HOUR), 1);
  assert.equal(candleIndexAtTime(bars, 5 * HOUR), 2);
  assert.equal(candleIndexAtTime([], HOUR), -1);
});

test('bounds the visible SVG window independently of exchange history size', () => {
  const bars = Array.from({ length: 500 }, (_, index) => candle(index * HOUR));
  assert.deepEqual(chartWindow(bars, 1000), { start: 200, end: 500, count: 300 });
  assert.deepEqual(chartWindow(bars, 1), { start: 488, end: 500, count: 12 });
  assert.deepEqual(chartWindow(bars.slice(0, 3), 80), { start: 0, end: 3, count: 3 });
  assert.deepEqual(chartWindow([], 80), { start: 0, end: 0, count: 0 });
});

test('a panned timestamp anchor stays fixed as new candles arrive or old candles leave the cache', () => {
  const bars = Array.from({ length: 100 }, (_, index) => candle(index * HOUR));
  const anchor = 70 * HOUR;
  const first = chartWindow(bars, 20, anchor);
  const appended = [...bars, candle(100 * HOUR)];
  const second = chartWindow(appended, 20, anchor);
  assert.deepEqual(second, first);
  const trimmed = appended.slice(5);
  const third = chartWindow(trimmed, 20, anchor);
  assert.equal(trimmed[third.start].timestamp, bars[first.start].timestamp);
  assert.equal(trimmed[third.end - 1].timestamp, anchor);
  assert.equal(chartWindow(appended, 20).end, appended.length);
});

test('price bounds handle empty, flat, zero and very small price series without division by zero', () => {
  for (const bars of [
    [],
    [candle(0, { open: 0, high: 0, low: 0, close: 0 })],
    [candle(0, { open: 1e-8, high: 1e-8, low: 1e-8, close: 1e-8 })],
  ]) {
    const domain = chartPriceDomain(bars);
    assert.ok(Number.isFinite(domain.min) && Number.isFinite(domain.max));
    assert.ok(domain.max > domain.min);
    assert.ok(domain.min >= 0);
  }
});

test('story markers use exclusive interval ends and do not bridge missing candle data', () => {
  const bars = [candle(HOUR), candle(2 * HOUR), candle(4 * HOUR)];
  const groups = clusterChartMarkers(
    bars,
    [
      { id: 'before', timestamp: HOUR - 1 },
      { id: 'first', timestamp: HOUR },
      { id: 'second', timestamp: 2 * HOUR },
      { id: 'gap', timestamp: 3 * HOUR },
      { id: 'last', timestamp: 5 * HOUR - 1 },
      { id: 'after', timestamp: 5 * HOUR },
    ],
    HOUR,
    600,
  );
  assert.deepEqual(
    groups.map(({ markerIds }) => markerIds),
    [['first'], ['second'], ['last']],
  );
  assert.equal(groups[0].from, HOUR);
  assert.equal(groups[0].to, 2 * HOUR);
  assert.equal(groups[2].to, 5 * HOUR);
});

test('nearby story markers collapse into non-overlapping buttons while preserving the full time range', () => {
  const bars = Array.from({ length: 10 }, (_, index) => candle(index * HOUR));
  const markers = [
    { id: 'post-1', timestamp: HOUR },
    { id: 'post-1', timestamp: HOUR },
    { id: 'news-1', timestamp: 2 * HOUR + 100 },
    { id: 'post-2', timestamp: 8 * HOUR },
  ];
  const groups = clusterChartMarkers(bars, markers, HOUR, 200);
  assert.deepEqual(groups, [
    { center: 2, from: HOUR, to: 3 * HOUR, markerIds: ['post-1', 'news-1'] },
    { center: 8.5, from: 8 * HOUR, to: 9 * HOUR, markerIds: ['post-2'] },
  ]);
  assert.equal(clusterChartMarkers(bars, markers, 0, 200).length, 0);
});
