import { Search, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type HeadersFunction,
  useNavigation,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import { marketsLoader } from '~/.server/controllers/markets/markets.controller';
import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { MARKET_ORDERS } from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import { useMarketWatchlist } from '~/lib/markets/use-market-watchlist';

import type { Route } from './+types/markets';
import { MarketAssetList } from './components/market-asset-list';
import {
  MarketError,
  MarketSelect,
  MarketVenueSelect,
} from './components/market-controls';
import { MarketPostFeed } from './components/market-post-feed';

export const loader = marketsLoader;
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });
export default function MarketsPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const { symbols, ready, toggle } = useMarketWatchlist();
  const matches =
    data.scope.viewerId === (root?.user?.id ?? null) &&
    data.scope.language === root?.lang;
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
  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(navigation.location?.search ?? params);
    next.delete('cursor');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { preventScrollReset: true });
  };
  const changeVenue = (venue: MarketVenue) => update(venue);
  const loading = navigation.state !== 'idle';
  const reload = () => void revalidator.revalidate();
  return (
    <section
      className="@container mx-auto min-w-0 space-y-8"
      aria-label={ui('markets.title')}
    >
      <PageSeo
        title={ui('markets.title')}
        description={ui('markets.description')}
        locale={data.scope.language}
        robots={
          data.query.keyword || data.query.view === 'watchlist'
            ? 'noindex,follow'
            : undefined
        }
      />
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">{ui('markets.title')}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {ui('markets.description')}
        </p>
      </header>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label={ui('markets.listFilter')} className="flex gap-2">
            <Button
              appearance={data.query.view === 'all' ? 'solid' : 'outline'}
              tone="neutral"
              aria-pressed={data.query.view === 'all'}
              className="rounded-full shadow-none"
              onClick={() => update({ view: '', symbols: '' })}
            >
              {ui('markets.allAssets')}
            </Button>
            <Button
              appearance={data.query.view === 'watchlist' ? 'solid' : 'outline'}
              tone="neutral"
              aria-pressed={data.query.view === 'watchlist'}
              className="rounded-full shadow-none"
              onClick={() => update({ view: 'watchlist', symbols: symbols.join(',') })}
            >
              <Star className="size-4" aria-hidden="true" />
              {ui('markets.watchlistCount', { count: symbols.length })}
            </Button>
          </div>
          <MarketSearch
            key={data.query.keyword}
            initial={data.query.keyword}
            loading={loading}
            onSearch={(keyword) => update({ keyword })}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{ui('markets.referenceMarket')}</span>
            <MarketVenueSelect venue={data.query} onChange={changeVenue} />
          </div>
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
        <div aria-busy={loading || !matches} className={loading ? 'opacity-60' : ''}>
          {matches ? (
            <MarketAssetList
              key={JSON.stringify([data.scope, data.query])}
              data={data}
              bookmarks={symbols}
              toggle={toggle}
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {ui('markets.loadingAssets')}
            </p>
          )}
        </div>
      </div>
      <section
        className="space-y-5 border-t border-border-subtle pt-7"
        aria-labelledby="market-posts"
      >
        <h2 id="market-posts" className="text-lg font-semibold">
          {ui('markets.questions')}
        </h2>
        {matches && (
          <MarketPostFeed
            key={JSON.stringify(data.scope)}
            scope={data.scope}
            page={data.posts}
            reload={reload}
            layout="masonry"
          />
        )}
      </section>
    </section>
  );
}
function MarketSearch({
  initial,
  onSearch,
  loading,
}: {
  initial: string;
  onSearch: (value: string) => void;
  loading: boolean;
}) {
  const ui = useUiTranslation();
  const [value, setValue] = useState(initial);
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.trim());
      }}
      className="flex w-full items-center gap-2 rounded-xl border border-border-subtle bg-surface-raised py-1.5 pr-1.5 pl-3 @min-[740px]:w-72"
    >
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={100}
        placeholder={ui('markets.searchPlaceholder')}
        aria-label={ui('markets.searchPlaceholder')}
        className="w-full min-w-0 bg-transparent text-sm outline-none"
      />
      {value && (
        <Button
          type="button"
          size="sm"
          iconOnly
          appearance="ghost"
          aria-label={ui('markets.clearSearch')}
          onClick={() => setValue('')}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      )}
      <Button type="submit" size="sm" appearance="soft" loading={loading}>
        {ui('markets.search')}
      </Button>
    </form>
  );
}
export function ErrorBoundary() {
  const revalidator = useRevalidator();
  return <MarketError retry={() => void revalidator.revalidate()} />;
}
