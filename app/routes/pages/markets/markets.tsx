import { Star } from 'lucide-react';
import { useEffect } from 'react';
import {
  type HeadersFunction,
  useLocation,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { marketsLoader } from '~/.server/controllers/markets/markets.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import { useCurrency } from '~/hooks/use-currency';
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import { MARKET_ORDERS } from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketWatchlist } from '~/lib/markets/use-market-watchlist';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';
import { useMarketView } from '~/stores/use-market-view';

import type { Route } from './+types/markets';
import { MarketAssetList } from './components/market-asset-list';
import {
  MarketError,
  MarketSelect,
  MarketVenueSelect,
} from './components/market-controls';
import { MarketSearch } from './components/market-search';
import { MarketSidePanel } from './components/market-side-panel';
import { MarketToolbar } from './components/market-toolbar';

export const handle = { ...pageSeoRouteHandle, sidePanel: 'page' } as const;
export const meta: Route.MetaFunction = ({ loaderData, error, location }) => {
  if (
    error ||
    !loaderData ||
    loaderData.query.keyword ||
    loaderData.query.view === 'watchlist'
  )
    return [];
  const ui = createUiTranslator(loaderData.scope.language);
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl('/markets', location.pathname),
      name: ui('markets.metaTitle'),
      description: ui('markets.metaDescription'),
      language: uiLanguage(loaderData.scope.language),
      type: 'CollectionPage',
    }),
  );
};

export const loader = marketsLoader;
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });
export default function MarketsPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const location = useLocation();
  const root = useRootLoaderData();
  const [currency] = useCurrency();
  const { layout, setLayout } = useMarketView();
  const isTabletOrDesktop = useTabletOrDesktopQuery();
  const visibleLayout = isTabletOrDesktop ? layout : 'grid';
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const { symbols, ready, toggle } = useMarketWatchlist();
  const matches =
    data.scope.viewerId === (root?.user?.id ?? null) &&
    data.scope.language === root?.lang &&
    data.currency === currency;
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);
  useEffect(() => {
    if (
      data.query.view !== 'watchlist' ||
      !ready ||
      data.query.symbols.join(',') === symbols.join(',')
    )
      return;
    const next = new URLSearchParams(params);
    if (symbols.length) next.set('symbols', symbols.join(','));
    else next.delete('symbols');
    next.delete('cursor');
    setParams(next, { replace: true, preventScrollReset: true });
  }, [data.query.view, data.query.symbols, ready, symbols, params, setParams]);
  const update = (changes: Record<string, string>, options?: { replace?: boolean }) => {
    const next = new URLSearchParams(navigation.location?.search ?? params);
    next.delete('cursor');
    if ('keyword' in changes) next.delete('q');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { preventScrollReset: true, ...options });
  };
  const changeVenue = (venue: MarketVenue) => update(venue);
  const loading = navigation.state !== 'idle';
  return (
    <section
      className="@container mx-auto min-w-0 space-y-8"
      aria-label={ui('markets.title')}
    >
      {matches && <MarketSidePanel />}
      <PageSeo
        title={ui('markets.metaTitle')}
        description={ui('markets.metaDescription')}
        locale={data.scope.language}
        canonicalUrl={getSitePageSeoUrl('/markets', location.pathname)}
        robots={
          data.query.keyword || data.query.view === 'watchlist'
            ? 'noindex,follow'
            : undefined
        }
      />
      <div className="space-y-4">
        <MarketToolbar layout={visibleLayout} onLayoutChange={setLayout}>
          <div
            role="group"
            aria-label={ui('markets.listFilter')}
            className="flex min-w-0 gap-1.5"
          >
            <Button
              appearance={data.query.view === 'all' ? 'solid' : 'outline'}
              tone="neutral"
              aria-pressed={data.query.view === 'all'}
              className="rounded-full px-3 text-xs shadow-none sm:px-4 sm:text-sm"
              onClick={() => update({ view: '', symbols: '' })}
            >
              {ui('markets.allAssets')}
            </Button>
            <Button
              appearance={data.query.view === 'watchlist' ? 'solid' : 'outline'}
              tone="neutral"
              aria-pressed={data.query.view === 'watchlist'}
              className="rounded-full px-3 text-xs shadow-none sm:px-4 sm:text-sm"
              onClick={() => update({ view: 'watchlist', symbols: symbols.join(',') })}
            >
              <Star className="size-4" aria-hidden="true" />
              {ui('markets.watchlistCount', { count: symbols.length })}
            </Button>
          </div>
        </MarketToolbar>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{ui('markets.referenceMarket')}</span>
            <MarketVenueSelect venue={data.query} onChange={changeVenue} />
          </div>
          <div className="flex w-full min-w-0 items-center gap-2 @min-[840px]:w-auto">
            <MarketSearch
              keyword={data.query.keyword}
              onSearch={(keyword) => update({ keyword }, { replace: true })}
            />
            <MarketSelect
              label={ui('markets.sort')}
              value={data.query.orderBy}
              onChange={(orderBy) => update({ orderBy })}
              options={MARKET_ORDERS.map((order) => ({
                value: order,
                label: ui(`markets.order_${order}`),
              }))}
            />
          </div>
        </div>
        <div aria-busy={loading || !matches} className={loading ? 'opacity-60' : ''}>
          {matches ? (
            <MarketAssetList
              key={JSON.stringify([data.scope, data.query])}
              data={data}
              layout={visibleLayout}
              bookmarks={symbols}
              toggle={toggle}
              paginationEnabled={!loading}
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {ui('markets.loadingAssets')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
export function ErrorBoundary() {
  const revalidator = useRevalidator();
  return <MarketError retry={() => void revalidator.revalidate()} />;
}
