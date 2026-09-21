import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';

export interface MarketChartMarker {
  id: string;
  timestamp: number;
}

export interface MarketChartRange {
  from: number;
  /** Exclusive end of the selected candle interval. */
  to: number;
}

export interface MarketChartSelection extends MarketChartRange {
  markerIds: string[];
}

export interface ChartMarkerCluster extends MarketChartSelection {
  /** Position in the visible candle window, measured in candle slots. */
  center: number;
}

/** Exchange responses are not guaranteed to arrive in chronological order. */
export function normalizeChartCandles(candles: readonly CommonCandle[]): CommonCandle[] {
  const unique = new Map<number, CommonCandle>();
  for (const candle of candles) {
    if (
      ![candle.timestamp, candle.open, candle.high, candle.low, candle.close].every(
        Number.isFinite,
      ) ||
      candle.timestamp < 0 ||
      candle.timestamp > 8_640_000_000_000_000 ||
      candle.low < 0 ||
      candle.low > Math.min(candle.open, candle.close) ||
      candle.high < Math.max(candle.open, candle.close)
    )
      continue;
    unique.set(candle.timestamp, {
      ...candle,
      volume: Number.isFinite(candle.volume) ? Math.max(0, candle.volume) : 0,
    });
  }
  return [...unique.values()].sort((a, b) => a.timestamp - b.timestamp);
}

/** Finds the last bar that started at or before the requested time. */
export function candleIndexAtTime(candles: readonly CommonCandle[], timestamp: number) {
  let low = 0;
  let high = candles.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (candles[middle].timestamp <= timestamp) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

/** End is exclusive. A null anchor follows new bars; a timestamp preserves a panned view. */
export function chartWindow(
  candles: readonly CommonCandle[],
  count: number,
  endTime: number | null = null,
) {
  if (!candles.length) return { start: 0, end: 0, count: 0 };
  const size = Math.min(
    candles.length,
    Math.max(12, Math.min(300, Math.round(count) || 80)),
  );
  const requestedEnd =
    endTime === null ? candles.length : candleIndexAtTime(candles, endTime) + 1;
  const end = Math.max(size, Math.min(candles.length, requestedEnd));
  return { start: end - size, end, count: size };
}

export function chartPriceDomain(candles: readonly CommonCandle[]) {
  if (!candles.length) return { min: 0, max: 1 };
  let min = Infinity;
  let max = -Infinity;
  for (const candle of candles) {
    min = Math.min(min, candle.low);
    max = Math.max(max, candle.high);
  }
  const span = max - min || Math.abs(max) * 0.01 || 1;
  return { min: Math.max(0, min - span * 0.08), max: max + span * 0.08 };
}

/** Group only real candle intervals; do not attach stories to a missing-data gap. */
export function clusterChartMarkers(
  candles: readonly CommonCandle[],
  markers: readonly MarketChartMarker[],
  intervalMs: number,
  plotWidth: number,
  minimumGap = 44,
): ChartMarkerCluster[] {
  if (!candles.length || !Number.isFinite(intervalMs) || intervalMs <= 0) return [];
  const buckets = new Map<number, Set<string>>();
  for (const marker of markers) {
    if (!Number.isFinite(marker.timestamp)) continue;
    const index = candleIndexAtTime(candles, marker.timestamp);
    if (index < 0 || marker.timestamp >= candles[index].timestamp + intervalMs) continue;
    const ids = buckets.get(index) ?? new Set<string>();
    ids.add(marker.id);
    buckets.set(index, ids);
  }
  const slotWidth = Math.max(1, plotWidth) / candles.length;
  const groups: ChartMarkerCluster[] = [];
  for (const [index, ids] of [...buckets].sort(([a], [b]) => a - b)) {
    const previous = groups.at(-1);
    const center = index + 0.5;
    if (previous && (center - previous.center) * slotWidth < minimumGap) {
      previous.to = candles[index].timestamp + intervalMs;
      previous.markerIds = [...new Set([...previous.markerIds, ...ids])];
      // Anchor merged groups midway between their first and last occupied candles.
      const first = candleIndexAtTime(candles, previous.from);
      previous.center = (first + index + 1) / 2;
    } else {
      groups.push({
        center,
        from: candles[index].timestamp,
        to: candles[index].timestamp + intervalMs,
        markerIds: [...ids],
      });
    }
  }
  return groups;
}
