import { memo } from 'react';

import type { Exchange } from '~/common/constants';
import {
  MarketCandleChart,
  type MarketChartMode,
} from '~/components/domain/market/chart/market-candle-chart';
import { Button } from '~/components/ui/primitives/button';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { useUiTranslation } from '~/lib/i18n';
import { marketCandleIntervalMs } from '~/lib/markets/candle-updates';
import type {
  MarketChartMarker,
  MarketChartRange,
  MarketChartSelection,
} from '~/lib/markets/chart-math';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketCandles } from '~/lib/markets/use-market-candles';
import { useMarketTicker, useMarketTickerStream } from '~/lib/markets/use-market-tickers';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import { MarketError } from './market-controls';

export const MarketLiveChart = memo(function MarketLiveChart({
  symbol,
  venue,
  unit,
  mode,
  initialTicker,
  tickers,
  markers,
  selectedRange,
  onSelectRange,
}: {
  symbol: string;
  venue: MarketVenue;
  unit: CommonCandleUnit;
  mode: MarketChartMode;
  initialTicker?: WarehouseTicker;
  tickers: readonly WarehouseTicker[];
  markers: readonly MarketChartMarker[];
  selectedRange: MarketChartRange | null;
  onSelectRange: (range: MarketChartSelection) => void;
}) {
  const ui = useUiTranslation();
  useMarketTickerStream(tickers);
  const ticker = useMarketTicker(
    initialTicker?.market ?? `${venue.exchange}:spot:${symbol}-${venue.quote}`,
    initialTicker,
  );
  const candles = useMarketCandles({
    exchange: venue.exchange as Exchange,
    base: symbol,
    quote: venue.quote,
    unit,
    ticker,
  });
  if (candles.error && !candles.candles.length)
    return <MarketError retry={candles.refresh} />;
  return (
    <div className="space-y-3">
      <MarketCandleChart
        key={`${venue.exchange}:${symbol}:${venue.quote}:${unit}`}
        candles={candles.candles}
        intervalMs={marketCandleIntervalMs(unit)}
        pair={`${symbol}/${venue.quote}`}
        quote={venue.quote}
        mode={mode}
        isLoading={candles.isLoading}
        markers={markers}
        selectedRange={selectedRange}
        onSelectRange={onSelectRange}
      />
      {candles.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 px-4 text-xs text-muted-foreground t:px-0"
        >
          <p>{ui('markets.loadError')}</p>
          <Button appearance="ghost" tone="neutral" size="xs" onClick={candles.refresh}>
            {ui('markets.retry')}
          </Button>
        </div>
      )}
    </div>
  );
});
