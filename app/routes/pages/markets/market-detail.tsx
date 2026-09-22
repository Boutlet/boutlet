import { ArrowLeft, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { marketDetailLoader } from '~/.server/controllers/markets/markets.controller';
import type { MarketChartMode } from '~/components/domain/market/chart/market-candle-chart';
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { Tabs, TabsList, TabsPanel, TabsTab } from '~/components/ui/primitives/tabs';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { useUiTranslation } from '~/lib/i18n';
import type { MarketChartSelection } from '~/lib/markets/chart-math';
import { marketAssetName, marketExchangeName } from '~/lib/markets/presentation';
import { MARKET_VENUES } from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketTimeZone } from '~/lib/markets/use-market-time-zone';
import { useMarketWatchlist } from '~/lib/markets/use-market-watchlist';

import type { Route } from './+types/market-detail';
import {
  MarketAssetLogo,
  MarketError,
  MarketSelect,
  MarketVenueSelect,
  MarketWatchButton,
} from './components/market-controls';
import { MarketLiveChart } from './components/market-live-chart';
import { MarketLivePrice } from './components/market-live-price';
import { MarketNews } from './components/market-news';
import { MarketPostFeed } from './components/market-post-feed';

export const loader = marketDetailLoader;

export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });

export default function MarketDetailPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const { symbols, toggle } = useMarketWatchlist();
  const { asset, scope, query } = data;
  const language = scope.language;
  const timeZone = useMarketTimeZone();
  const name = marketAssetName(asset, language);
  const [mode, setMode] = useState<MarketChartMode>('candle');
  const unit: CommonCandleUnit = params.get('unit') === '1d' ? '1d' : '1h';
  const availableTickers = useMemo(
    () =>
      data.tickers.filter(
        (item) =>
          item.base === asset.symbol &&
          item.type === 'spot' &&
          MARKET_VENUES.some(
            (venue) => venue.exchange === item.exchange && venue.quote === item.quote,
          ),
      ),
    [data.tickers, asset.symbol],
  );
  const initialTicker =
    availableTickers.find(
      (item) => item.exchange === query.exchange && item.quote === query.quote,
    ) ?? availableTickers[0];
  const venue = useMemo(
    () => ({
      exchange: initialTicker?.exchange ?? query.exchange,
      quote: initialTicker?.quote ?? query.quote,
    }),
    [initialTicker?.exchange, initialTicker?.quote, query.exchange, query.quote],
  );
  const venues = MARKET_VENUES.filter((item) =>
    availableTickers.some(
      (ticker) => ticker.exchange === item.exchange && ticker.quote === item.quote,
    ),
  );
  const markers = useMemo(
    () =>
      data.markers.map((item) => ({
        id: `${item.kind}:${item.id}`,
        timestamp: Date.parse(item.publishedAt),
      })),
    [data.markers],
  );
  const matches =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);
  const update = useCallback(
    (changes: Record<string, string>) => {
      const next = new URLSearchParams(navigation.location?.search ?? params);
      next.delete('postsCursor');
      next.delete('newsCursor');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      setParams(next, { preventScrollReset: true });
    },
    [navigation.location?.search, params, setParams],
  );
  const changeVenue = (next: MarketVenue) => update({ ...next, from: '', to: '' });
  const range = useMemo(
    () => ({ from: query.from, to: query.to }),
    [query.from, query.to],
  );
  const selectRange = useCallback(
    (selected: MarketChartSelection) =>
      update({ from: String(selected.from), to: String(selected.to) }),
    [update],
  );
  const rangeSelected = range.from !== null && range.to !== null;
  const rangeLabel = rangeSelected
    ? new Intl.DateTimeFormat(language, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone,
      }).formatRange(new Date(range.from!), new Date(range.to!)) + ` ${timeZone}`
    : ui('markets.latestStories');
  const reload = () => void revalidator.revalidate();
  return (
    <section className="@container mx-auto min-w-0 space-y-7" aria-label={name}>
      <PageSeo
        title={ui('markets.assetPageTitle', { name, symbol: asset.symbol })}
        description={ui('markets.assetPageDescription', { name })}
        locale={language}
      />
      <Link
        to={`/markets?${new URLSearchParams({ exchange: venue.exchange, quote: venue.quote })}`}
        className="inline-flex items-center gap-2 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ui('markets.allMarkets')}
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-center gap-3">
          <MarketAssetLogo asset={asset} large />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
              <MarketWatchButton
                symbol={asset.symbol}
                active={symbols.includes(asset.symbol)}
                toggle={toggle}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {asset.symbol} · {marketExchangeName(venue.exchange, language)} /{' '}
              {venue.quote}
            </p>
          </div>
        </div>
        <MarketLivePrice
          asset={asset}
          venue={venue}
          initialTicker={initialTicker}
          language={language}
        />
      </header>
      <section
        className="min-w-0 space-y-5 rounded-2xl border border-border-subtle bg-surface-raised p-3 sm:p-5"
        aria-label={ui('markets.chart')}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MarketVenueSelect
            venue={venue}
            venues={venues.length ? venues : MARKET_VENUES}
            onChange={changeVenue}
          />
          <div className="flex items-center gap-2">
            <MarketSelect
              value={unit}
              label={ui('markets.interval')}
              options={[
                { value: '1h', label: ui('markets.oneHour') },
                { value: '1d', label: ui('markets.oneDay') },
              ]}
              onChange={(value) => update({ unit: value, from: '', to: '' })}
            />
            <MarketSelect
              value={mode}
              label={ui('markets.chartStyle')}
              options={[
                { value: 'candle', label: ui('markets.candles') },
                { value: 'line', label: ui('markets.line') },
              ]}
              onChange={(value) => setMode(value as MarketChartMode)}
            />
          </div>
        </div>
        {!venues.length && !data.errors.tickers ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            {ui('markets.chartEmpty')}
          </p>
        ) : (
          <MarketLiveChart
            symbol={asset.symbol}
            venue={venue}
            unit={unit}
            mode={mode}
            initialTicker={initialTicker}
            tickers={data.tickers}
            markers={matches ? markers : []}
            selectedRange={rangeSelected ? { from: range.from!, to: range.to! } : null}
            onSelectRange={selectRange}
          />
        )}
        {data.errors.markers && (
          <p className="text-xs text-muted-foreground">{ui('markets.markerError')}</p>
        )}
      </section>
      <section
        className="space-y-5"
        aria-labelledby="market-stories"
        aria-busy={navigation.state !== 'idle' || !matches}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="market-stories" className="text-lg font-semibold">
            {ui('markets.storiesAtTheTime')}
          </h2>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{rangeLabel}</span>
            {rangeSelected && (
              <Button
                appearance="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                aria-label={ui('markets.clearRange')}
                onClick={() => update({ from: '', to: '' })}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        <Tabs
          appearance="underline"
          value={query.tab}
          onValueChange={(value) => update({ tab: String(value) })}
        >
          <TabsList aria-label={ui('markets.storyType')}>
            <TabsTab value="posts">{ui('markets.posts')}</TabsTab>
            <TabsTab value="news">{ui('markets.news')}</TabsTab>
          </TabsList>
          <TabsPanel value="posts" className="pt-5">
            {matches && (
              <MarketPostFeed
                key={JSON.stringify([scope, asset.symbol, range])}
                symbol={asset.symbol}
                scope={scope}
                page={data.posts}
                range={range}
                reload={reload}
              />
            )}
          </TabsPanel>
          <TabsPanel value="news" className="pt-5">
            {matches && (
              <MarketNews
                key={JSON.stringify([scope, asset.symbol, range])}
                symbol={asset.symbol}
                scope={scope}
                range={range}
                initial={data.news}
              />
            )}
          </TabsPanel>
        </Tabs>
      </section>
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const ui = useUiTranslation();
  const revalidator = useRevalidator();
  return (
    <div className="py-10 text-center">
      {isRouteErrorResponse(error) && error.status === 404 ? (
        <p className="py-8 text-muted-foreground">{ui('markets.assetNotFound')}</p>
      ) : (
        <MarketError retry={() => void revalidator.revalidate()} />
      )}
      <Link to="/markets" className="text-sm text-brand-text">
        {ui('markets.allMarkets')}
      </Link>
    </div>
  );
}
