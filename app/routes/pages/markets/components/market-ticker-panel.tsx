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
  formatMarketPriceGap,
  marketAssetName,
  marketExchangeName,
  marketPriceGap,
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

function useConvertedLastPrice(initialTicker?: WarehouseTicker) {
  const [currency] = useCurrency();
  const exchangeRates = useExchangeRates();
  const ticker = useMarketTicker(initialTicker?.market, initialTicker);
  if (!initialTicker) return null;
  return convertCurrencyAmount(
    ticker?.lastPrice ?? initialTicker.lastPrice,
    ticker?.quote ?? initialTicker.quote,
    currency,
    exchangeRates,
  );
}

const MarketVenueTicker = memo(function MarketVenueTicker({
  ticker: initialTicker,
  language,
  selected,
  referencePrice,
  onSelect,
}: {
  ticker: WarehouseTicker;
  language: string;
  selected?: boolean;
  referencePrice?: number | null;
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
  const turnover = ticker?.volumeQuote24h ?? initialTicker.volumeQuote24h;
  const volume = ticker?.volume24h ?? initialTicker.volume24h;
  const convertedTurnover = convertCurrencyAmount(
    turnover,
    nativeQuote,
    currency,
    exchangeRates,
  );
  if (selected) {
    return (
      <div className="flex min-w-0 items-center justify-between gap-4">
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
        <div className="shrink-0 space-y-0.5 text-right tabular-nums">
          <p
            className="whitespace-nowrap text-xs"
            title={`${name} · ${ui('markets.turnover24h')}`}
          >
            {formatMarketActivity(convertedTurnover, currency, language)}
          </p>
          <p
            className="whitespace-nowrap text-[11px] leading-4 text-muted-foreground"
            title={`${name} · ${ui('markets.volume24h')}`}
          >
            {formatMarketActivity(volume, initialTicker.base, language)}
          </p>
        </div>
      </div>
    );
  }
  const gapLabel = formatMarketPriceGap(
    marketPriceGap(converted, referencePrice),
    language,
  );
  return (
    <button
      type="button"
      onClick={onSelect}
      className="min-w-0 space-y-0.5 rounded-lg p-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <p className="truncate text-xs font-medium text-muted-foreground">{name}</p>
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span
          className="truncate text-sm font-semibold tracking-tight tabular-nums"
          title={convertedTitle}
        >
          {formatConvertedMarketPrice(converted, currency, language)}
        </span>
        {gapLabel && (
          <span
            className="shrink-0 text-[11px] font-normal text-muted-foreground tabular-nums"
            title={ui('markets.versusSelected')}
          >
            {gapLabel}
          </span>
        )}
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
  useMarketTickerStream(tickers);
  const selected =
    tickers.find(
      (ticker) => ticker.exchange === venue.exchange && ticker.quote === venue.quote,
    ) ?? tickers[0];
  const referencePrice = useConvertedLastPrice(selected);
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
              referencePrice={referencePrice}
              onSelect={() =>
                onSelectVenue({ exchange: ticker.exchange, quote: ticker.quote })
              }
            />
          ))}
        </div>
      )}
    </aside>
  );
});
