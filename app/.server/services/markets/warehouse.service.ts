import { env } from '~/.server/lib/utils';
import { withTimeoutSignal } from '~/lib/fetch';
import {
  listedMarketAssets,
  shouldScanAnotherListedPage,
} from '~/lib/markets/listed-assets';
import {
  MARKET_LIST_FETCH_SIZE,
  MARKET_LIST_SCAN_LIMIT,
  MARKET_PAGE_SIZE,
  MARKET_STORIES_PAGE_SIZE,
  MARKET_VENUES,
} from '~/lib/markets/queries';
import type { MarketListQuery, MarketRange, MarketVenue } from '~/lib/markets/types';
import {
  encodeVenueVolumeCursor,
  nextVenueVolumeEntries,
  rankVenueTickers,
  venueVolumePageStart,
} from '~/lib/markets/venue-volume';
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

export function loadMarketAssets(
  query: MarketListQuery,
  signal: AbortSignal,
  limit = MARKET_PAGE_SIZE,
  symbols?: string[],
) {
  const requestedSymbols =
    symbols ?? (query.view === 'watchlist' ? query.symbols : undefined);
  if (!symbols && query.view === 'watchlist' && query.symbols.length === 0) {
    return Promise.resolve({
      items: [],
      cursor: null,
    } as WarehouseItemsData<CryptoAsset>);
  }
  return readWarehouse<WarehouseItemsData<CryptoAsset>>(
    '/v1/markets/crypto',
    {
      orderBy: query.orderBy,
      limit,
      cursor: symbols ? undefined : query.cursor,
      keyword: symbols ? undefined : query.keyword,
      symbols: requestedSymbols,
      withMiniChart24h: false,
    },
    signal,
  );
}

const KEYWORD_MATCH_PAGE_SIZE = 100;
const KEYWORD_MATCH_SCAN_LIMIT = 8;

/** Directory pages skip assets that are not listed on the selected venue. */
export async function loadListedMarketDirectory(
  query: MarketListQuery,
  signal: AbortSignal,
) {
  if (query.orderBy === 'volume') return loadVenueVolumeDirectory(query, signal);
  const items: CryptoAsset[] = [];
  const tickers: WarehouseTicker[] = [];
  let cursor = query.cursor;
  let nextCursor: string | null = null;
  const fetchLimit =
    query.view === 'watchlist' ? MARKET_PAGE_SIZE : MARKET_LIST_FETCH_SIZE;
  const scanLimit = query.view === 'watchlist' ? 1 : MARKET_LIST_SCAN_LIMIT;
  for (let page = 0; page < scanLimit; page++) {
    const assets = await loadMarketAssets({ ...query, cursor }, signal, fetchLimit);
    const pageTickers = await loadMarketTickers(
      assets.items.map((asset) => asset.symbol),
      signal,
      query,
    );
    items.push(...listedMarketAssets(assets.items, pageTickers, query));
    tickers.push(...pageTickers);
    nextCursor = assets.cursor ?? null;
    cursor = nextCursor;
    if (
      !shouldScanAnotherListedPage(
        items.length,
        cursor,
        page,
        MARKET_PAGE_SIZE,
        scanLimit,
      )
    )
      break;
  }
  return { assets: { items, cursor: nextCursor }, tickers };
}

/**
 * Quote-turnover order follows the selected venue's spot ticker, then pages with
 * a cursor on that ranking. Warehouse asset order stays global and is not used.
 */
async function loadVenueVolumeDirectory(query: MarketListQuery, signal: AbortSignal) {
  if (query.view === 'watchlist' && query.symbols.length === 0) {
    return { assets: { items: [], cursor: null }, tickers: [] };
  }
  if (query.view === 'watchlist') {
    const assets = await loadMarketAssets(
      { ...query, cursor: null },
      signal,
      Math.max(query.symbols.length, 1),
    );
    const tickers = await loadMarketTickers(
      assets.items.map((asset) => asset.symbol),
      signal,
      query,
    );
    const preloaded = new Map(
      assets.items.map((asset) => [asset.symbol.toUpperCase(), asset]),
    );
    return pageVenueVolumeDirectory(
      rankVenueTickers(tickers, query),
      query.cursor,
      (bases) =>
        Promise.resolve(
          bases.flatMap((base) => {
            const asset = preloaded.get(base.toUpperCase());
            return asset ? [asset] : [];
          }),
        ),
    );
  }
  let ranked = rankVenueTickers(await loadVenueTickers(query, signal), query);
  if (query.keyword) {
    const matched = await loadKeywordSymbols(query, signal);
    ranked = ranked.filter((ticker) => matched.has(ticker.base));
  }
  return pageVenueVolumeDirectory(ranked, query.cursor, (bases) =>
    loadAssetsBySymbols(query, bases, signal),
  );
}

function loadVenueTickers(venue: MarketVenue, signal: AbortSignal) {
  return readWarehouse<WarehouseItemsData<WarehouseTicker>>(
    '/v1/markets/tickers',
    {
      exchanges: [venue.exchange],
      type: 'spot',
      quotes: [venue.quote],
    },
    signal,
  ).then((result) => result.items);
}

async function loadKeywordSymbols(query: MarketListQuery, signal: AbortSignal) {
  const symbols = new Set<string>();
  let cursor: string | null = null;
  for (let page = 0; page < KEYWORD_MATCH_SCAN_LIMIT; page++) {
    const assets = await loadMarketAssets(
      { ...query, view: 'all', cursor, orderBy: 'market-cap' },
      signal,
      KEYWORD_MATCH_PAGE_SIZE,
    );
    for (const asset of assets.items) symbols.add(asset.symbol.toUpperCase());
    const next = assets.cursor ?? null;
    if (!next || next === cursor) break;
    cursor = next;
  }
  return symbols;
}

function loadAssetsBySymbols(
  query: MarketListQuery,
  symbols: string[],
  signal: AbortSignal,
) {
  if (symbols.length === 0) return Promise.resolve([] as CryptoAsset[]);
  return loadMarketAssets(
    { ...query, keyword: '', view: 'all', cursor: null, orderBy: 'market-cap' },
    signal,
    symbols.length,
    symbols,
  ).then((result) => result.items);
}

async function pageVenueVolumeDirectory(
  ranked: WarehouseTicker[],
  cursor: string | null,
  loadAssets: (symbols: string[]) => Promise<CryptoAsset[]>,
) {
  const items: CryptoAsset[] = [];
  const tickers: WarehouseTicker[] = [];
  let index = venueVolumePageStart(ranked, cursor);
  while (items.length < MARKET_PAGE_SIZE && index < ranked.length) {
    const batch = ranked.slice(index, index + MARKET_PAGE_SIZE);
    const assets = await loadAssets(batch.map((ticker) => ticker.base));
    const bySymbol = new Map(assets.map((asset) => [asset.symbol.toUpperCase(), asset]));
    const selected = nextVenueVolumeEntries(
      batch,
      new Set(bySymbol.keys()),
      0,
      MARKET_PAGE_SIZE - items.length,
    );
    for (const ticker of selected.entries) {
      const asset = bySymbol.get(ticker.base);
      if (!asset) continue;
      items.push(asset);
      tickers.push(ticker);
    }
    index += selected.index;
  }
  return {
    assets: {
      items,
      cursor: index < ranked.length ? encodeVenueVolumeCursor(ranked[index - 1]!) : null,
    },
    tickers,
  };
}

export function loadMarketAsset(symbol: string, signal: AbortSignal, assetSlug?: string) {
  return readWarehouse<CryptoAsset>(
    `/v1/markets/crypto/${encodeURIComponent(symbol)}`,
    { assetSlug },
    signal,
  ).then((asset) => {
    if (
      !asset?.slug ||
      (assetSlug && asset.slug !== assetSlug) ||
      asset.symbol.toUpperCase() !== symbol.toUpperCase()
    ) {
      throw new MarketWarehouseError(404);
    }
    return asset;
  });
}

export function loadMarketTickers(
  symbols: string[],
  signal: AbortSignal,
  venue?: MarketVenue,
  assetSlug?: string,
) {
  if (symbols.length === 0) return Promise.resolve([]);
  const venues = venue ? [venue] : MARKET_VENUES;
  return readWarehouse<WarehouseItemsData<WarehouseTicker> & { assetSlug?: string }>(
    '/v1/markets/tickers',
    {
      exchanges: [...new Set(venues.map((item) => item.exchange))],
      type: 'spot',
      bases: symbols,
      quotes: [...new Set(venues.map((item) => item.quote))],
      ...(assetSlug && { assetSlug, limit: 10 }),
    },
    signal,
  ).then((result) => (assetSlug && result.assetSlug !== assetSlug ? [] : result.items));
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
      lang: language.startsWith('ja') ? 'ja' : language.startsWith('ko') ? 'ko' : 'en',
      from: range.from,
      // Warehouse uses inclusive bounds; posts use the same interval with lt.
      to: range.to === null ? null : range.to - 1,
      cursor,
      limit,
    },
    signal,
  );
}

/** Revalidate a public list entry after its one-minute visibility freshness expires. */
export async function loadMarketNewsById(
  id: string,
  signal: AbortSignal,
): Promise<News | null> {
  try {
    return await readWarehouse<News>(
      `/v1/socials/news/${encodeURIComponent(id)}`,
      {},
      signal,
    );
  } catch (error) {
    if (error instanceof MarketWarehouseError && error.status === 404) return null;
    throw error;
  }
}
