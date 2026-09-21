import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

import type { MarketLiveTicker } from './ticker-stream';

const INTERVALS: Partial<Record<CommonCandleUnit, number>> = {
  '1m': 60_000,
  '3m': 180_000,
  '5m': 300_000,
  '10m': 600_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '2h': 7_200_000,
  '4h': 14_400_000,
  '6h': 21_600_000,
  '8h': 28_800_000,
  '12h': 43_200_000,
  '1d': 86_400_000,
  '3d': 259_200_000,
  '1w': 604_800_000,
};

export function marketCandleIntervalMs(unit: CommonCandleUnit): number {
  return INTERVALS[unit] ?? 0;
}

export function normalizeMarketCandles(values: unknown, limit = 200): CommonCandle[] {
  if (!Array.isArray(values)) return [];
  const candles = new Map<number, CommonCandle>();
  for (const value of values) {
    if (!value || typeof value !== 'object') continue;
    const candle = value as CommonCandle;
    if (
      ![
        candle.timestamp,
        candle.open,
        candle.high,
        candle.low,
        candle.close,
        candle.volume,
      ].every(Number.isFinite)
    )
      continue;
    if (
      candle.timestamp <= 0 ||
      candle.low <= 0 ||
      candle.volume < 0 ||
      candle.high < Math.max(candle.open, candle.close) ||
      candle.low > Math.min(candle.open, candle.close)
    )
      continue;
    candles.set(candle.timestamp, candle);
  }
  return [...candles.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-limit);
}

export function updateMarketCandles(
  candles: CommonCandle[],
  ticker: Pick<MarketLiveTicker, 'lastPrice' | 'time'>,
  unit: CommonCandleUnit,
  limit = 200,
): { candles: CommonCandle[]; needsRefresh: boolean } {
  const last = candles.at(-1);
  const interval = marketCandleIntervalMs(unit);
  if (
    !last ||
    !interval ||
    !Number.isFinite(ticker.lastPrice) ||
    ticker.lastPrice <= 0 ||
    ticker.time < last.timestamp
  ) {
    return { candles, needsRefresh: false };
  }
  const intervalsSinceLast = Math.floor((ticker.time - last.timestamp) / interval);
  // Never invent a series of historical OHLC candles after a connection gap.
  if (intervalsSinceLast > 1) return { candles, needsRefresh: true };
  if (intervalsSinceLast === 1) {
    return {
      candles: [
        ...candles,
        {
          timestamp: last.timestamp + interval,
          open: ticker.lastPrice,
          high: ticker.lastPrice,
          low: ticker.lastPrice,
          close: ticker.lastPrice,
          volume: 0,
        },
      ].slice(-limit),
      needsRefresh: false,
    };
  }
  const high = Math.max(last.high, ticker.lastPrice);
  const low = Math.min(last.low, ticker.lastPrice);
  if (high === last.high && low === last.low && ticker.lastPrice === last.close)
    return { candles, needsRefresh: false };
  return {
    candles: [...candles.slice(0, -1), { ...last, high, low, close: ticker.lastPrice }],
    needsRefresh: false,
  };
}
