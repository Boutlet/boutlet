import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import {
  buildCryptoTickerMarketPath,
  normalizeCryptoTickerIdentity,
} from '~/common/utils/crypto-ticker';
import { InfoIcon, MarketIcon } from '~/components/icons';
import { Avatar } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { useCurrency } from '~/hooks/use-currency';
import { useExchangeRates } from '~/hooks/use-exchange-rates';
import { MediaQuery } from '~/hooks/use-media-query';
import { convertCurrencyAmount } from '~/lib/currency/exchange-rates';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  formatConvertedMarketPrice,
  formatMarketActivity,
  formatMarketChange,
  marketAssetName,
  marketExchangeName,
} from '~/lib/markets/presentation';

import { tickerSparkline } from './ticker-model';
import { TickerLoadError, useTickerData } from './use-ticker-data';

const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(MediaQuery.MOBILE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(MediaQuery.MOBILE).matches;
const serverSnapshot = () => false;

export type CryptoTickerProps = {
  assetSlug: string;
  symbol: string;
  mode?: 'editor' | 'feed' | 'detail';
  /** Hidden masonry measurements must never issue network requests or open UI. */
  measurement?: boolean;
  className?: string;
};

/** Price is a live read model; the saved document only contains the asset identity. */
export function CryptoTicker({
  assetSlug,
  symbol,
  mode = 'detail',
  measurement = false,
  className,
}: CryptoTickerProps) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [currency] = useCurrency();
  const exchangeRates = useExchangeRates();
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const identity = normalizeCryptoTickerIdentity({ assetSlug, symbol });
  const href = buildCryptoTickerMarketPath(identity);
  const { asset, venues } = useTickerData({
    assetSlug: identity?.assetSlug ?? '',
    symbol: identity?.symbol ?? '',
    element,
    active: !!identity && !measurement,
    open,
  });
  const data = asset.data;
  const stats = data?.stats;
  // Use the query observation time so rendering stays deterministic, including SSR.
  const now = Math.max(asset.dataUpdatedAt, asset.errorUpdatedAt);
  const graph = tickerSparkline(data?.miniChart24h, now);
  const quote = stats?.quoteAsset || 'USD';
  // Convert only the display layer so all readers still share the same quote cache.
  // The normalized sparkline has the same shape under a single positive FX rate.
  const converted = (amount: number | null | undefined, from = quote) =>
    convertCurrencyAmount(amount, from, currency, exchangeRates);
  const price = formatConvertedMarketPrice(converted(stats?.price), currency, language);
  const turnover = formatMarketActivity(
    converted(stats?.volumeQuote24h),
    currency,
    language,
  );
  const updated =
    stats?.aggregatedAt && Number.isFinite(Date.parse(stats.aggregatedAt))
      ? new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(
          new Date(stats.aggregatedAt),
        )
      : null;
  const unavailable =
    !identity || (asset.error instanceof TickerLoadError && asset.error.status === 404);
  const status = unavailable
    ? ui('cryptoTicker.unavailableAsset')
    : asset.isError && !data
      ? ui('cryptoTicker.unavailable')
      : ui('cryptoTicker.loading');
  const direction = Number.isFinite(stats?.priceChangePct24h)
    ? stats.priceChangePct24h > 0
      ? 'text-positive'
      : stats.priceChangePct24h < 0
        ? 'text-negative'
        : 'text-muted-foreground'
    : 'text-muted-foreground';
  const marketLink = href ? (
    <Link
      to={href}
      className="text-sm font-semibold text-brand-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
    >
      {ui('cryptoTicker.marketLink')} →
    </Link>
  ) : null;
  const details = (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{identity?.symbol ?? symbol}</p>
          <p className="truncate text-xs text-muted-foreground">
            {data ? marketAssetName(data, language) : assetSlug}
          </p>
        </div>
        <div className="text-right tabular-nums">
          <p className="font-semibold">{price}</p>
          <p className={cn('text-xs', direction)}>
            {formatMarketChange(stats?.priceChangePct24h, language)}
          </p>
        </div>
      </div>
      {data ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-surface-raised p-3 text-xs">
          {[
            [
              ui('cryptoTicker.high24h'),
              formatConvertedMarketPrice(converted(stats?.high24h), currency, language),
            ],
            [
              ui('cryptoTicker.low24h'),
              formatConvertedMarketPrice(converted(stats?.low24h), currency, language),
            ],
            [ui('cryptoTicker.volume24h'), turnover],
            [
              ui('cryptoTicker.marketCap'),
              formatMarketActivity(converted(stats?.marketCap), currency, language),
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="m-0 mt-1 break-words tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p role="status" className="text-muted-foreground">
          {status}
        </p>
      )}
      {data && (
        <div>
          <p className="mb-2 text-xs font-semibold">
            {ui('cryptoTicker.exchangePrices')}
          </p>
          {venues.data?.length ? (
            <ul className="divide-y divide-border-subtle">
              {venues.data.map((venue) => (
                <li
                  key={venue.market}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div>
                    <span>{marketExchangeName(venue.exchange, language)}</span>
                    <span className="ml-1 text-muted-foreground">{venue.pair}</span>
                  </div>
                  <span className="shrink-0 tabular-nums">
                    {formatConvertedMarketPrice(
                      converted(venue.lastPrice, venue.quote),
                      currency,
                      language,
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground" role="status">
              {venues.isPending
                ? ui('cryptoTicker.loading')
                : venues.isError
                  ? ui('cryptoTicker.exchangePricesUnavailable')
                  : ui('cryptoTicker.noExchangePrices')}
            </p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {ui('cryptoTicker.aggregateHint')}
          </p>
        </div>
      )}
      {asset.isError && !unavailable && (
        <Button size="sm" appearance="outline" onClick={() => void asset.refetch()}>
          {ui('cryptoTicker.retry')}
        </Button>
      )}
      {marketLink}
    </div>
  );
  const info = <InfoIcon className="size-4" />;
  const infoClass = 'size-11 shrink-0 text-muted-foreground t:size-8';
  return (
    // This group only stops the parent feed-card action; its links and buttons handle interaction.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={setElement}
      role="group"
      aria-label={ui('cryptoTicker.details')}
      data-slot="crypto-ticker"
      data-no-post-open="true"
      data-mode={mode}
      contentEditable={false}
      className={cn(
        'my-3 h-[148px] w-full min-w-0 rounded-2xl border border-border-subtle bg-surface-raised px-3 py-2 text-foreground t:px-4',
        className,
      )}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="flex h-14 min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {data ? (
            <Avatar
              src={data.logo?.small || data.logo?.tiny}
              alt=""
              aria-hidden="true"
              size="sm"
              className="size-7 shrink-0"
              fallback={data.symbol.slice(0, 2)}
            />
          ) : (
            <MarketIcon className="size-7 shrink-0 text-brand-text" />
          )}
          {href && !measurement ? (
            <Link
              to={href}
              className="min-w-0 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
            >
              <span className="block truncate text-sm font-semibold">
                {identity.symbol}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {data ? marketAssetName(data, language) : assetSlug}
              </span>
            </Link>
          ) : (
            <span className="truncate text-sm font-semibold">{symbol}</span>
          )}
        </div>
        <div className="max-w-[52%] min-w-0 text-right tabular-nums">
          <p className="truncate text-sm font-semibold">{price}</p>
          <p className={cn('text-xs', direction)}>
            {formatMarketChange(stats?.priceChangePct24h, language)}
          </p>
        </div>
        {!measurement &&
          (mobile ? (
            <Drawer open={open} onOpenChange={setOpen} swipeDirection="down">
              <DrawerTrigger
                appearance="ghost"
                iconOnly
                size="sm"
                className={infoClass}
                aria-label={ui('cryptoTicker.expand')}
              >
                {info}
              </DrawerTrigger>
              <DrawerPanel
                className="pb-[env(safe-area-inset-bottom)] data-[swipe-direction=down]:max-h-[90dvh]"
                closeButtonProps={{ label: ui('shared.close') }}
              >
                <DrawerContent className="overflow-hidden">
                  <DrawerHeader>
                    <DrawerTitle>{ui('cryptoTicker.details')}</DrawerTitle>
                  </DrawerHeader>
                  <DrawerBody className="min-h-0 overflow-y-auto overscroll-contain">
                    {details}
                  </DrawerBody>
                </DrawerContent>
              </DrawerPanel>
            </Drawer>
          ) : (
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                appearance="ghost"
                iconOnly
                size="sm"
                className={infoClass}
                aria-label={ui('cryptoTicker.expand')}
                openOnHover
                delay={250}
                closeDelay={180}
              >
                {info}
              </PopoverTrigger>
              <PopoverContent
                side="right"
                align="start"
                positionerProps={{ collisionPadding: 12 }}
                className="max-h-(--available-height) w-80 max-w-[calc(100vw-24px)] gap-4 overflow-y-auto p-4"
                initialFocus={(interaction) => interaction === 'keyboard'}
              >
                <PopoverTitle className="pr-8">{ui('cryptoTicker.details')}</PopoverTitle>
                <PopoverCloseButton />
                {details}
              </PopoverContent>
            </Popover>
          ))}
      </div>
      <div className={cn('flex h-10 items-center justify-center', direction)}>
        {graph ? (
          <svg
            role="img"
            aria-label={ui('cryptoTicker.chartLabel', { symbol })}
            viewBox="0 0 300 36"
            preserveAspectRatio="none"
            className="h-9 w-full overflow-visible"
          >
            <polyline
              points={graph}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <span className="truncate text-xs text-muted-foreground" role="status">
            {data ? ui('cryptoTicker.chartUnavailable') : status}
          </span>
        )}
      </div>
      <div className="mt-1 flex h-5 min-w-0 items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="truncate" title={ui('cryptoTicker.volume24h')}>
          {currency} · {ui('cryptoTicker.period24h')} · {turnover}
        </span>
        {updated && (
          <span className="shrink-0" title={stats?.aggregatedAt ?? undefined}>
            {ui('cryptoTicker.updatedAt', { time: updated })}
          </span>
        )}
      </div>
    </div>
  );
}
