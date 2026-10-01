import type { MarketVenue } from '~/lib/markets/types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

export function isListedOnVenue(ticker: WarehouseTicker, venue: MarketVenue) {
  return (
    ticker.exchange === venue.exchange &&
    ticker.quote === venue.quote &&
    ticker.type === 'spot'
  );
}

/** Keep directory rows that have a spot market on the selected venue. */
export function listedMarketAssets(
  assets: CryptoAsset[],
  tickers: WarehouseTicker[],
  venue: MarketVenue,
) {
  const bases = new Set(
    tickers
      .filter((ticker) => isListedOnVenue(ticker, venue))
      .map((ticker) => ticker.base),
  );
  return assets.filter((asset) => bases.has(asset.symbol));
}

export function shouldScanAnotherListedPage(
  listedCount: number,
  cursor: string | null | undefined,
  pageIndex: number,
  pageSize: number,
  scanLimit: number,
) {
  return Boolean(cursor) && listedCount < pageSize && pageIndex + 1 < scanLimit;
}
