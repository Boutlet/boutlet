import { hashKey } from '@tanstack/react-query';
import { ArrowLeft, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useLocation,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { marketDetailLoader } from '~/.server/controllers/markets/markets.controller';
import type { MarketChartMode } from '~/components/domain/market/chart/market-candle-chart';
import { PostFeedLayoutToggle } from '~/components/domain/post/post-feed-layout-toggle';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from '~/components/ui/primitives/tabs';
import { useCurrency } from '~/hooks/use-currency';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import type { MarketChartSelection } from '~/lib/markets/chart-math';
import {
  getAvailableMarketTickers,
  getMarketDetailBackLink,
} from '~/lib/markets/detail-navigation';
import { marketAssetName } from '~/lib/markets/presentation';
import { getMarketCandleUnit, getMarketVenues } from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketTimeZone } from '~/lib/markets/use-market-time-zone';
import { useMarketWatchlist } from '~/lib/markets/use-market-watchlist';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';
import { usePostFeedView } from '~/stores/use-post-feed-view';

import type { Route } from './+types/market-detail';
import { MarketAllStories } from './components/market-all-stories';
import {
  MarketError,
  MarketSelect,
  MarketVenueSelect,
} from './components/market-controls';
import { MarketLiveChart } from './components/market-live-chart';
import { MarketNews } from './components/market-news';
import { MarketPostFeed } from './components/market-post-feed';
import { MarketSidePanel } from './components/market-side-panel';
import { MarketTickerPanel } from './components/market-ticker-panel';

export const handle = {
  ...pageSeoRouteHandle,
  mobileHeaderBack: 'markets',
  sidePanel: 'page',
} as const;

export const meta: Route.MetaFunction = ({ loaderData, error, location }) => {
  if (error || !loaderData) return [];
  const { asset, scope } = loaderData;
  const ui = createUiTranslator(scope.language);
  const name = marketAssetName(asset, scope.language);
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl(
        `/markets/${encodeURIComponent(asset.symbol)}`,
        location.pathname,
      ),
      name: ui('markets.assetPageTitle', { name, symbol: asset.symbol }),
      description: ui('markets.assetPageDescription', { name, symbol: asset.symbol }),
      language: uiLanguage(scope.language),
      about: { '@type': 'Thing', name, alternateName: asset.symbol },
    }),
  );
};

export const loader = marketDetailLoader;

export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });

export default function MarketDetailPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const location = useLocation();
  const root = useRootLoaderData();
  const [currency] = useCurrency();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const { symbols, toggle } = useMarketWatchlist();
  const { asset, scope, query } = data;
  const language = scope.language;
  const detailRef = useListScrollRestoration<HTMLElement>({
    queryKey: ['markets', 'detail', scope, asset.symbol, query],
    scopeKey: hashKey([scope.viewerId]),
    ready: true,
    itemCount: 1,
    viewKey: 'market-detail',
    preserveScrollOnSearchChange: true,
  });
  const backLink = getMarketDetailBackLink(location.state, data);
  const timeZone = useMarketTimeZone();
  const name = marketAssetName(asset, language);
  const [mode, setMode] = useState<MarketChartMode>('candle');
  const layout = usePostFeedView((state) => state.layout);
  const setLayout = usePostFeedView((state) => state.setLayout);
  const unit = getMarketCandleUnit(params);
  const availableTickers = useMemo(
    () => getAvailableMarketTickers(data.tickers, asset.symbol, data.currency),
    [data.tickers, asset.symbol, data.currency],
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
  const preferredVenues = getMarketVenues(data.currency);
  const venues = preferredVenues.filter((item) =>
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
    scope.viewerId === (root?.user?.id ?? null) &&
    scope.language === root?.lang &&
    data.currency === currency;
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);
  const update = useCallback(
    (changes: Record<string, string>) => {
      const next = new URLSearchParams(navigation.location?.search ?? params);
      next.delete('postsCursor');
      next.delete('newsCursor');
      next.delete('mixedCursor');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      setParams(next, { preventScrollReset: true, state: location.state });
    },
    [location.state, navigation.location?.search, params, setParams],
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
    : null;
  const reload = () => void revalidator.revalidate();
  return (
    <section
      ref={detailRef}
      className="@container mx-auto min-w-0 space-y-7"
      aria-label={name}
    >
      {matches && <MarketSidePanel symbol={asset.symbol} />}
      <PageSeo
        title={ui('markets.assetPageTitle', { name, symbol: asset.symbol })}
        description={ui('markets.assetPageDescription', {
          name,
          symbol: asset.symbol,
        })}
        locale={language}
        canonicalUrl={getSitePageSeoUrl(
          `/markets/${encodeURIComponent(asset.symbol)}`,
          location.pathname,
        )}
      />
      <Button
        nativeButton={false}
        render={<Link {...backLink} />}
        size="sm"
        tone="neutral"
        appearance="ghost"
        className="hidden text-sm font-normal text-muted-foreground d:inline-flex"
      >
        <ArrowLeft aria-hidden="true" />
        {ui('markets.allMarkets')}
      </Button>
      <div className="grid items-start gap-6 d:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]">
        <MarketTickerPanel
          asset={asset}
          language={language}
          venue={venue}
          tickers={availableTickers}
          bookmarked={symbols.includes(asset.symbol)}
          toggle={toggle}
          onSelectVenue={changeVenue}
        />
        <section
          className="-mx-4 min-w-0 space-y-5 border-y border-border-subtle bg-surface py-5 t:mx-0 t:rounded-2xl t:border t:bg-surface-raised t:p-5"
          aria-label={ui('markets.chart')}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 t:px-0">
            <MarketVenueSelect
              venue={venue}
              venues={venues.length ? venues : preferredVenues}
              onChange={changeVenue}
            />
            <div className="flex items-center gap-2">
              <MarketSelect
                value={unit}
                label={ui('markets.interval')}
                options={[
                  { value: '1m', label: ui('markets.oneMinute') },
                  { value: '5m', label: ui('markets.fiveMinutes') },
                  { value: '10m', label: ui('markets.tenMinutes') },
                  { value: '30m', label: ui('markets.thirtyMinutes') },
                  { value: '1h', label: ui('markets.oneHour') },
                  { value: '4h', label: ui('markets.fourHours') },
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
          {!venues.length && (query.assetSlug || !data.errors.tickers) ? (
            <p className="px-4 py-20 text-center text-sm text-muted-foreground t:px-0">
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
            <p className="px-4 text-xs text-muted-foreground t:px-0">
              {ui('markets.markerError')}
            </p>
          )}
        </section>
      </div>
      <section
        className="space-y-5"
        aria-label={ui('markets.storiesAtTheTime')}
        aria-busy={navigation.state !== 'idle' || !matches}
      >
        <Tabs
          appearance="underline"
          value={query.tab}
          onValueChange={(value) => update({ tab: String(value) })}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList aria-label={ui('markets.storyType')}>
              <TabsTab value="all">{ui('markets.allStories')}</TabsTab>
              <TabsTab value="posts">{ui('markets.posts')}</TabsTab>
              <TabsTab value="news">{ui('markets.news')}</TabsTab>
              <TabsIndicator />
            </TabsList>
            <div className="flex items-center gap-2">
              {rangeLabel && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{rangeLabel}</span>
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
                </div>
              )}
              <PostFeedLayoutToggle
                layout={layout}
                onLayoutChange={setLayout}
                className="hidden t:block"
              />
            </div>
          </div>
          <TabsPanel value="all" className="pt-5">
            {matches && (
              <MarketAllStories
                key={JSON.stringify([scope, asset.symbol, range])}
                symbol={asset.symbol}
                scope={scope}
                range={range}
                layout={layout}
                initial={data.mixed ?? null}
                initialCursor={query.mixedCursor}
                reload={reload}
              />
            )}
          </TabsPanel>
          <TabsPanel value="posts" className="pt-5">
            {matches && (
              <MarketPostFeed
                key={JSON.stringify([scope, asset.symbol, range])}
                symbol={asset.symbol}
                scope={scope}
                page={data.posts}
                range={range}
                layout={layout}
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
                layout={layout}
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
  const location = useLocation();
  const root = useRootLoaderData();
  const detailRef = useListScrollRestoration({
    queryKey: ['markets', 'detail-error', location.pathname],
    scopeKey: hashKey([root?.user?.id ?? null]),
    ready: true,
    itemCount: 1,
    viewKey: 'market-detail',
  });
  const backLink = getMarketDetailBackLink(location.state);
  return (
    <div ref={detailRef} className="py-10 text-center">
      {isRouteErrorResponse(error) && error.status === 404 ? (
        <p className="py-8 text-muted-foreground">{ui('markets.assetNotFound')}</p>
      ) : (
        <MarketError retry={() => void revalidator.revalidate()} />
      )}
      <Link {...backLink} className="text-sm text-brand-text">
        {ui('markets.allMarkets')}
      </Link>
    </div>
  );
}
