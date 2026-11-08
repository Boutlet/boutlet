import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

import type {
  MarketDetailQuery,
  MarketListQuery,
  MarketOrder,
  MarketRange,
  MarketVenue,
} from './types';
import { orderMarketVenues } from './venue-priority';

export const MARKET_PAGE_SIZE = 20;
export const MARKET_LIST_FETCH_SIZE = 40;
export const MARKET_LIST_SCAN_LIMIT = 3;
export const MARKET_STORIES_PAGE_SIZE = 20;
export const MARKET_ORDERS: MarketOrder[] = ['volume', 'market-cap', 'gainers', 'losers'];
export const MARKET_VENUES: MarketVenue[] = [
  { exchange: 'upbit', quote: 'KRW' },
  { exchange: 'bithumb', quote: 'KRW' },
  { exchange: 'coinbase', quote: 'USD' },
  { exchange: 'binance', quote: 'USDT' },
  { exchange: 'kraken', quote: 'USD' },
  { exchange: 'okx', quote: 'USDT' },
  { exchange: 'bitbank', quote: 'JPY' },
];
export function getMarketVenues(currency: string): MarketVenue[] {
  return orderMarketVenues(MARKET_VENUES, currency);
}

export const MARKET_CANDLE_UNITS: CommonCandleUnit[] = [
  '1m',
  '5m',
  '10m',
  '30m',
  '1h',
  '4h',
  '1d',
];
export const MARKET_CANDLE_UNIT_DEFAULT: CommonCandleUnit = '30m';

export function getMarketCandleUnit(params: URLSearchParams): CommonCandleUnit {
  const unit = params.get('unit');
  return MARKET_CANDLE_UNITS.includes(unit as CommonCandleUnit)
    ? (unit as CommonCandleUnit)
    : MARKET_CANDLE_UNIT_DEFAULT;
}

export function normalizeMarketSymbol(value: string | null | undefined): string | null {
  const symbol = value?.trim().toUpperCase();
  return symbol && /^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(symbol) ? symbol : null;
}

export function getMarketVenue(params: URLSearchParams, currency = 'USD'): MarketVenue {
  const exchange = params.get('exchange');
  const quote = params.get('quote')?.toUpperCase();
  const defaultVenue = getMarketVenues(currency)[0];
  return (
    MARKET_VENUES.find((venue) => venue.exchange === exchange && venue.quote === quote) ??
    MARKET_VENUES.find((venue) => venue.exchange === exchange) ??
    defaultVenue
  );
}

function cursor(params: URLSearchParams, key: string) {
  const value = params.get(key)?.trim();
  return value && value.length <= 4096 ? value : null;
}

/** Half-open candle intervals avoid showing boundary posts in two candles. */
export function getMarketRange(params: URLSearchParams): MarketRange {
  const fromText = params.get('from');
  const toText = params.get('to');
  const from = Number(fromText);
  const to = Number(toText);
  if (
    !fromText ||
    !toText ||
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(to) ||
    from <= 0 ||
    to <= from ||
    to > 8.64e15 ||
    to - from > 366 * 86_400_000
  )
    return { from: null, to: null };
  return { from, to };
}

export function getMarketListQuery(
  params: URLSearchParams,
  currency = 'USD',
): MarketListQuery {
  const order = params.get('orderBy');
  const venue = getMarketVenue(params, currency);
  const symbols = [
    ...new Set(
      params
        .getAll('symbols')
        .flatMap((value) => value.split(','))
        .map(normalizeMarketSymbol)
        .filter((symbol): symbol is string => !!symbol),
    ),
  ].slice(0, 100);
  return {
    ...venue,
    keyword: (params.get('keyword') ?? params.get('q') ?? '').trim().slice(0, 100),
    orderBy: MARKET_ORDERS.includes(order as MarketOrder)
      ? (order as MarketOrder)
      : MARKET_ORDERS[0],
    view: params.get('view') === 'watchlist' ? 'watchlist' : 'all',
    symbols,
    // A default venue can change with fiat. Only a bound cursor belongs to this list.
    cursor: params.get('exchange') === venue.exchange ? cursor(params, 'cursor') : null,
  };
}

export function getMarketDetailQuery(
  params: URLSearchParams,
  currency = 'USD',
): MarketDetailQuery {
  const tab = params.get('tab');
  const assetSlug = params.get('assetSlug')?.trim().toLowerCase();
  return {
    ...getMarketVenue(params, currency),
    ...getMarketRange(params),
    ...(assetSlug && /^[a-z0-9][a-z0-9-]{0,119}$/.test(assetSlug) ? { assetSlug } : {}),
    tab: tab === 'posts' || tab === 'news' ? tab : 'all',
    postsCursor: cursor(params, 'postsCursor'),
    newsCursor: cursor(params, 'newsCursor'),
    mixedCursor: cursor(params, 'mixedCursor'),
  };
}

export function marketStoriesSearch(query: MarketDetailQuery) {
  const params = new URLSearchParams({
    exchange: query.exchange,
    quote: query.quote,
    tab: query.tab,
  });
  if (query.from !== null && query.to !== null) {
    params.set('from', String(query.from));
    params.set('to', String(query.to));
  }
  if (query.assetSlug) params.set('assetSlug', query.assetSlug);
  if (query.postsCursor) params.set('postsCursor', query.postsCursor);
  if (query.newsCursor) params.set('newsCursor', query.newsCursor);
  if (query.mixedCursor) params.set('mixedCursor', query.mixedCursor);
  return params;
}
