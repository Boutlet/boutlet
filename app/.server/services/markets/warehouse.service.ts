import { env } from '~/.server/lib/utils';
import { withTimeoutSignal } from '~/lib/fetch';
import {
  MARKET_PAGE_SIZE,
  MARKET_STORIES_PAGE_SIZE,
  MARKET_VENUES,
} from '~/lib/markets/queries';
import type { MarketListQuery, MarketRange } from '~/lib/markets/types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';
import type { News } from '~/lib/warehouse/types/news/news.types';
import type { WarehouseItemsData } from '~/lib/warehouse/types/warehouse.types';

const WAREHOUSE_URL = 'https://api.boutlet.app';
type Query = Record<string, string | number | boolean | string[] | null | undefined>;

export class MarketWarehouseError extends Error {
  constructor(readonly status: number) {
    super(`Market data request failed (${status})`);
  }
}

/** Credentials stay server-side; navigation cancellation also aborts the upstream call. */
async function readWarehouse<T>(
  path: string,
  query: Query,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();
  const url = new URL(path, WAREHOUSE_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    for (const item of Array.isArray(value) ? value : [value])
      url.searchParams.append(key, String(item));
  }
  const timeout = withTimeoutSignal(8_000, signal);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', 'X-API-Key': env('WAREHOUSE_API_KEY') },
      signal: timeout.signal,
    });
    if (!response.ok) throw new MarketWarehouseError(response.status);
    return (await response.json()) as T;
  } finally {
    timeout.cancel();
  }
}

export function loadMarketAssets(query: MarketListQuery, signal: AbortSignal) {
  if (query.view === 'watchlist' && query.symbols.length === 0) {
    return Promise.resolve({
      items: [],
      cursor: null,
    } as WarehouseItemsData<CryptoAsset>);
  }
  return readWarehouse<WarehouseItemsData<CryptoAsset>>(
    '/v1/markets/crypto',
    {
      orderBy: query.orderBy,
      limit: MARKET_PAGE_SIZE,
      cursor: query.cursor,
      keyword: query.keyword,
      symbols: query.view === 'watchlist' ? query.symbols : undefined,
      withMiniChart24h: false,
    },
    signal,
  );
}

export function loadMarketAsset(symbol: string, signal: AbortSignal) {
  return readWarehouse<CryptoAsset>(
    `/v1/markets/crypto/${encodeURIComponent(symbol)}`,
    {},
    signal,
  );
}

export function loadMarketTickers(symbols: string[], signal: AbortSignal) {
  if (symbols.length === 0) return Promise.resolve([]);
  return readWarehouse<WarehouseItemsData<WarehouseTicker>>(
    '/v1/markets/tickers',
    {
      exchanges: [...new Set(MARKET_VENUES.map((venue) => venue.exchange))],
      type: 'spot',
      bases: symbols,
      quotes: [...new Set(MARKET_VENUES.map((venue) => venue.quote))],
    },
    signal,
  ).then((result) => result.items);
}

export function loadMarketNews({
  symbol,
  language,
  range,
  cursor,
  signal,
  limit = MARKET_STORIES_PAGE_SIZE,
}: {
  symbol: string;
  language: string;
  range: MarketRange;
  cursor?: string | null;
  signal: AbortSignal;
  limit?: number;
}) {
  return readWarehouse<WarehouseItemsData<News>>(
    '/v1/socials/news',
    {
      orderBy: 'desc',
      symbols: [symbol],
      lang: language.startsWith('ko') ? 'ko' : 'en',
      from: range.from,
      // Warehouse uses inclusive bounds; posts use the same interval with lt.
      to: range.to === null ? null : range.to - 1,
      cursor,
      limit,
    },
    signal,
  );
}
