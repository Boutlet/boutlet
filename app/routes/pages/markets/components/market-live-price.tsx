import { memo } from 'react';

import { useUiTranslation } from '~/lib/i18n';
import { formatMarketChange, formatMarketPrice } from '~/lib/markets/presentation';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketTicker } from '~/lib/markets/use-market-tickers';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

/** Subscribe only this price block, so live ticks never rerender the story feed. */
export const MarketLivePrice = memo(function MarketLivePrice({
  asset,
  venue,
  initialTicker,
  language,
}: {
  asset: CryptoAsset;
  venue: MarketVenue;
  initialTicker?: WarehouseTicker;
  language: string;
}) {
  const ui = useUiTranslation();
  const ticker = useMarketTicker(
    initialTicker?.market ?? `${venue.exchange}:spot:${asset.symbol}-${venue.quote}`,
    initialTicker,
  );
  const price = ticker?.lastPrice ?? asset.stats?.price;
  const change = ticker?.lastPriceChangePercent ?? asset.stats?.priceChangePct24h;
  return (
    <div className="space-y-1 sm:text-right">
      <p className="text-2xl font-semibold tracking-tight tabular-nums">
        {formatMarketPrice(
          price,
          ticker?.quote ?? asset.stats?.quoteAsset ?? 'USD',
          language,
        )}
      </p>
      <p
        className={`text-sm tabular-nums ${change && change > 0 ? 'text-brand-text' : change && change < 0 ? 'text-danger-text' : 'text-muted-foreground'}`}
      >
        {formatMarketChange(change, language)}{' '}
        <span className="text-xs text-muted-foreground">
          {ui(ticker ? 'markets.exchangeChange' : 'markets.change24h')}
        </span>
      </p>
      {!ticker && (
        <p className="text-xs text-muted-foreground">{ui('markets.aggregatePrice')}</p>
      )}
    </div>
  );
});
