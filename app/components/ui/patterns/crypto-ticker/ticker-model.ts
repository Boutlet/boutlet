export const TICKER_PRICE_TTL = 60_000;
export const TICKER_VENUE_TTL = 15_000;
export const tickerAssetKey = (assetSlug: string, symbol: string) =>
  ['cryptoTicker', 'asset', assetSlug, symbol] as const;
export const tickerVenueKey = (assetSlug: string, symbol: string) =>
  ['cryptoTicker', 'venues', assetSlug, symbol] as const;

/** Upstream is hourly USD data. Do not fabricate a chart for a missing series. */
export function tickerSparkline(
  input: readonly { pointAt: string; price: number }[] | null | undefined,
  now: number,
) {
  const byTime = new Map<number, number>();
  for (const point of input ?? []) {
    const time = Date.parse(point.pointAt);
    if (
      Number.isFinite(time) &&
      time <= now &&
      time >= now - 24 * 60 * 60_000 &&
      Number.isFinite(point.price) &&
      point.price > 0
    )
      byTime.set(time, point.price);
  }
  const points = [...byTime].sort(([a], [b]) => a - b).slice(-24);
  if (points.length < 2) return null;
  const min = Math.min(...points.map(([, price]) => price));
  const max = Math.max(...points.map(([, price]) => price));
  const first = points[0][0];
  const duration = points.at(-1)![0] - first;
  return points
    .map(([time, price]) => {
      const x = ((time - first) / duration) * 300;
      const y = max === min ? 18 : 32 - ((price - min) / (max - min)) * 28;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
}

export function tickerIsStale(aggregatedAt: string | null | undefined, now: number) {
  const timestamp = Date.parse(aggregatedAt ?? '');
  return !Number.isFinite(timestamp) || now - timestamp > 5 * TICKER_PRICE_TTL;
}
