import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { convertCurrencyAmount, type ExchangeRates } from '~/lib/currency/exchange-rates';

export const TICKER_PRICE_TTL = 60_000;
export const TICKER_VENUE_TTL = 15_000;
export const tickerAssetKey = (assetSlug: string, symbol: string) =>
  ['cryptoTicker', 'asset', assetSlug, symbol] as const;
export const tickerVenueKey = (assetSlug: string, symbol: string) =>
  ['cryptoTicker', 'venues', assetSlug, symbol] as const;

const VENUE_PRIORITY: Record<string, readonly string[]> = {
  KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
  JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
  USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
};

/** Skip unavailable quotes, then follow the reader's currency-specific exchange order.
 * Multiple markets from one exchange use its most liquid convertible quote. */
export function selectTickerVenues(
  items: readonly CryptoTicker[] | undefined,
  currency: string,
  rates: ExchangeRates,
) {
  const priority = VENUE_PRIORITY[currency.toUpperCase()] ?? VENUE_PRIORITY.USD;
  const rows = (items ?? [])
    .flatMap((venue) => {
      if (!priority.includes(venue.exchange)) return [];
      const displayPrice = convertCurrencyAmount(
        venue.lastPrice,
        venue.quote,
        currency,
        rates,
      );
      if (displayPrice === null) return [];
      return [
        {
          ...venue,
          displayPrice,
          volumeUsd:
            convertCurrencyAmount(venue.volumeQuote24h, venue.quote, 'USD', rates) ?? 0,
        },
      ];
    })
    .sort(
      (a, b) =>
        priority.indexOf(a.exchange) - priority.indexOf(b.exchange) ||
        b.volumeUsd - a.volumeUsd ||
        a.market.localeCompare(b.market),
    );
  return rows
    .filter(
      (venue, index) =>
        rows.findIndex((row) => row.exchange === venue.exchange) === index,
    )
    .slice(0, 3);
}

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
