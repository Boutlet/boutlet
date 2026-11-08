import { getMarketVenues } from './queries';
import type { MarketDetailData, MarketVenue } from './types';

/** Keep venue preference order and exclude unsupported/non-spot ticker pairs. */
export function getAvailableMarketTickers(
  tickers: MarketDetailData['tickers'],
  symbol: string,
  currency = 'USD',
) {
  return getMarketVenues(currency).flatMap((venue) =>
    tickers.filter(
      (item) =>
        item.base === symbol &&
        item.type === 'spot' &&
        item.exchange === venue.exchange &&
        item.quote === venue.quote,
    ),
  );
}

export function getMarketListPath(venue: MarketVenue): string {
  return `/markets?${new URLSearchParams({ exchange: venue.exchange, quote: venue.quote })}`;
}

/** Header and desktop link return to the venue actually displayed by the detail page. */
export function getMarketDetailBackPath(
  data?: Pick<MarketDetailData, 'asset' | 'tickers' | 'query' | 'currency'>,
): string {
  if (!data) return '/markets';
  const available = getAvailableMarketTickers(
    data.tickers,
    data.asset.symbol,
    data.currency,
  );
  const ticker =
    available.find(
      (item) => item.exchange === data.query.exchange && item.quote === data.query.quote,
    ) ?? available[0];
  return getMarketListPath(ticker ?? data.query);
}

type MarketListOrigin = { entryKey: string; href: string };

export function createMarketDetailNavigationState(location: {
  key: string;
  pathname: string;
  search: string;
}) {
  return {
    marketListOrigin: {
      entryKey: location.key,
      href: `/markets${location.search}`,
    },
  };
}

function getMarketListOrigin(state: unknown): MarketListOrigin | null {
  if (!state || typeof state !== 'object' || !('marketListOrigin' in state)) return null;
  const origin = state.marketListOrigin;
  if (
    !origin ||
    typeof origin !== 'object' ||
    !('entryKey' in origin) ||
    !('href' in origin)
  )
    return null;
  if (
    typeof origin.entryKey !== 'string' ||
    !origin.entryKey ||
    typeof origin.href !== 'string' ||
    !/^\/markets(?:\?[^#]*)?$/.test(origin.href)
  )
    return null;
  return { entryKey: origin.entryKey, href: origin.href };
}

/** Explicit return links retain list filters and request the matching scroll snapshot. */
export function getMarketDetailBackLink(
  state: unknown,
  data?: Pick<MarketDetailData, 'asset' | 'tickers' | 'query' | 'currency'>,
) {
  const origin = getMarketListOrigin(state);
  return origin
    ? { to: origin.href, state: { marketListRestoreEntryKey: origin.entryKey } }
    : { to: getMarketDetailBackPath(data), state: undefined };
}

export function getMarketListRestoreEntryKey(state: unknown): string | undefined {
  if (!state || typeof state !== 'object' || !('marketListRestoreEntryKey' in state))
    return undefined;
  const key = state.marketListRestoreEntryKey;
  return typeof key === 'string' && key ? key : undefined;
}
