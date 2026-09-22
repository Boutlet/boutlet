import { memo } from 'react';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';
import { cn } from 'tailwind-variants';

import { useCurrency } from '~/hooks/use-currency';
import { useExchangeRates } from '~/hooks/use-exchange-rates';
import { convertCurrencyAmount } from '~/lib/currency/exchange-rates';
import { useUiTranslation } from '~/lib/i18n';
import {
  formatConvertedMarketPrice,
  formatMarketActivity,
  formatMarketChange,
  formatMarketPrice,
  marketAssetName,
  marketExchangeName,
} from '~/lib/markets/presentation';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketPriceAnimation } from '~/lib/markets/use-market-price-animation';
import { useMarketTicker, useMarketTickerStream } from '~/lib/markets/use-market-tickers';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import { MarketAssetLogo, MarketWatchButton } from './market-controls';

function changeDirection(change: number | null | undefined) {
  return Number.isFinite(change) && change !== 0 ? (change > 0 ? 'up' : 'down') : null;
}

function ChangeValue({
  change,
  language,
  className,
  title,
}: {
  change: number | null | undefined;
  language: string;
  className?: string;
  title?: string;
}) {
  const direction = changeDirection(change);
  return (
    <p
      title={title}
      className={cn(
        'flex items-center gap-1 tabular-nums',
        direction === 'up'
          ? 'text-positive'
          : direction === 'down'
            ? 'text-negative'
            : 'text-muted-foreground',
        className,
      )}
    >
      {direction === 'up' && <FaCaretUp className="size-2 shrink-0" aria-hidden="true" />}
      {direction === 'down' && (
        <FaCaretDown className="size-2 shrink-0" aria-hidden="true" />
      )}
      {formatMarketChange(change, language)}
    </p>
  );
}

const MarketVenueTicker = memo(function MarketVenueTicker({
  ticker: initialTicker,
  language,
  selected,
  onSelect,
}: {
  ticker: WarehouseTicker;
  language: string;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const ui = useUiTranslation();
  const [currency] = useCurrency();
  const exchangeRates = useExchangeRates();
  const ticker = useMarketTicker(initialTicker.market, initialTicker);
  const nativeQuote = ticker?.quote ?? initialTicker.quote;
  const price = ticker?.lastPrice ?? initialTicker.lastPrice;
  const change = ticker?.lastPriceChangePercent ?? initialTicker.lastPriceChangePercent;
  const converted = convertCurrencyAmount(price, nativeQuote, currency, exchangeRates);
  const priceRef = useMarketPriceAnimation({
    market: ticker?.market ?? initialTicker.market,
    currency,
    price: ticker?.lastPrice,
    enabled: Boolean(selected && converted != null),
  });
  const name = marketExchangeName(initialTicker.exchange, language);
  const convertedTitle =
    converted == null ? ui('markets.conversionUnavailable') : undefined;
  if (selected) {
    return (
      <div className="min-w-0 space-y-1">
        <p className="truncate text-xs font-medium text-muted-foreground">{name}</p>
        <p
          ref={priceRef}
          className="truncate text-3xl font-semibold tracking-tight tabular-nums"
          title={convertedTitle}
        >
          {formatConvertedMarketPrice(converted, currency, language)}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="truncate text-sm text-muted-foreground tabular-nums">
            {formatMarketPrice(price, nativeQuote, language)}
          </p>
          <ChangeValue
            change={change}
            language={language}
            className="text-sm"
            title={ui('markets.exchangeChange')}
          />
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onSelect}
      className="min-w-0 space-y-0.5 rounded-lg p-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <p className="truncate text-xs font-medium text-muted-foreground">{name}</p>
      <p
        className="truncate text-sm font-semibold tracking-tight tabular-nums"
        title={convertedTitle}
      >
        {formatConvertedMarketPrice(converted, currency, language)}
      </p>
      <p className="truncate text-[11px] leading-4 text-muted-foreground tabular-nums">
        {formatMarketPrice(price, nativeQuote, language)}
      </p>
      <ChangeValue
        change={change}
        language={language}
        className="text-xs"
        title={ui('markets.exchangeChange')}
      />
    </button>
  );
});

const MarketVenueTurnover = memo(function MarketVenueTurnover({
  ticker: initialTicker,
  language,
}: {
  ticker: WarehouseTicker;
  language: string;
}) {
  const ui = useUiTranslation();
  const [currency] = useCurrency();
  const exchangeRates = useExchangeRates();
  const ticker = useMarketTicker(initialTicker.market, initialTicker);
  const nativeQuote = ticker?.quote ?? initialTicker.quote;
  const turnover = ticker?.volumeQuote24h ?? initialTicker.volumeQuote24h;
  const converted = convertCurrencyAmount(turnover, nativeQuote, currency, exchangeRates);
  return (
    <p
      className="flex min-w-0 items-baseline justify-between gap-3 text-sm tabular-nums"
      title={`${marketExchangeName(initialTicker.exchange, language)} · ${ui('markets.turnover24h')}`}
    >
      <span className="truncate text-muted-foreground">
        {marketExchangeName(initialTicker.exchange, language)}
      </span>
      <span className="shrink-0 whitespace-nowrap">
        {formatMarketActivity(converted, currency, language)}
      </span>
    </p>
  );
});

export const MarketTickerPanel = memo(function MarketTickerPanel({
  asset,
  language,
  venue,
  tickers,
  bookmarked,
  toggle,
  onSelectVenue,
}: {
  asset: CryptoAsset;
  language: string;
  venue: MarketVenue;
  tickers: readonly WarehouseTicker[];
  bookmarked: boolean;
  toggle: (symbol: string) => boolean;
  onSelectVenue: (venue: MarketVenue) => void;
}) {
  const ui = useUiTranslation();
  useMarketTickerStream(tickers);
  const selected =
    tickers.find(
      (ticker) => ticker.exchange === venue.exchange && ticker.quote === venue.quote,
    ) ?? tickers[0];
  const others = tickers.filter(
    (ticker) =>
      ticker.exchange !== selected?.exchange || ticker.quote !== selected?.quote,
  );
  return (
    <aside className="min-w-0 space-y-6" aria-label={marketAssetName(asset, language)}>
      <div className="flex min-w-0 items-center gap-3">
        <MarketAssetLogo asset={asset} large />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {marketAssetName(asset, language)}
            </h1>
            <MarketWatchButton
              symbol={asset.symbol}
              active={bookmarked}
              toggle={toggle}
            />
          </div>
          <p className="text-sm text-muted-foreground">{asset.symbol}</p>
        </div>
      </div>
      {selected && (
        <MarketVenueTicker ticker={selected} language={language} selected />
      )}
      {others.length > 0 && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-3">
          {others.map((ticker) => (
            <MarketVenueTicker
              key={ticker.market}
              ticker={ticker}
              language={language}
              onSelect={() =>
                onSelectVenue({ exchange: ticker.exchange, quote: ticker.quote })
              }
            />
          ))}
        </div>
      )}
      {tickers.length > 0 && (
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <h2 className="text-xs font-medium text-muted-foreground">
            {ui('markets.dailyTurnover')}
          </h2>
          <div className="space-y-1.5">
            {tickers.map((ticker) => (
              <MarketVenueTurnover
                key={ticker.market}
                ticker={ticker}
                language={language}
              />
            ))}
          </div>
        </div>
      )}
    </aside>
  );
});
