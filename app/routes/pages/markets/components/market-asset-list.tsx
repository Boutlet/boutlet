import { hashKey, useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { FaCaretDown, FaCaretUp } from 'react-icons/fa';
import { Link, useLocation } from 'react-router';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { useCurrency } from '~/hooks/use-currency';
import { useExchangeRates } from '~/hooks/use-exchange-rates';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import { convertCurrencyAmount, type ExchangeRates } from '~/lib/currency/exchange-rates';
import { useUiTranslation } from '~/lib/i18n';
import { LIST_SCROLL_SNAPSHOT_TTL } from '~/lib/lists/list-scroll-snapshot';
import {
  createMarketDetailNavigationState,
  getMarketListRestoreEntryKey,
} from '~/lib/markets/detail-navigation';
import { requestMarketResource } from '~/lib/markets/market-request';
import {
  formatConvertedMarketPrice,
  formatMarketActivity,
  formatMarketChange,
  formatMarketPrice,
  marketAssetName,
  marketExchangeName,
  marketPath,
} from '~/lib/markets/presentation';
import type { MarketsAssetsData, MarketStorySummary } from '~/lib/markets/types';
import { useMarketPriceAnimation } from '~/lib/markets/use-market-price-animation';
import { useMarketTicker, useMarketTickerStream } from '~/lib/markets/use-market-tickers';
import { getPostPath } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';
import type { MarketLayout } from '~/stores/use-market-view';

import { MarketAssetLogo, MarketError, MarketWatchButton } from './market-controls';

export function MarketAssetList({
  data,
  bookmarks,
  toggle,
  paginationEnabled,
  layout,
}: {
  paginationEnabled: boolean;
  layout: MarketLayout;
  data: MarketsAssetsData;
  bookmarks: string[];
  toggle: (symbol: string) => boolean;
}) {
  const ui = useUiTranslation();
  const [currency] = useCurrency();
  const exchangeRates = useExchangeRates();
  const location = useLocation();
  const queryKey = ['markets', 'assets', 'related-stories-v2', data.scope, data.query];
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({
        keyword: data.query.keyword,
        orderBy: data.query.orderBy,
        view: data.query.view,
        symbols: data.query.symbols.join(','),
        exchange: data.query.exchange,
        quote: data.query.quote,
      });
      if (pageParam) params.set('cursor', pageParam);
      const result = await requestMarketResource<MarketsAssetsData>(
        '/resources/markets/assets',
        params,
        signal,
        data.scope,
      );
      if (result.errors.assets || !result.assets)
        throw new Error('Market assets unavailable');
      return result;
    },
    initialData:
      data.assets && !data.errors.assets
        ? { pages: [data], pageParams: [null] }
        : undefined,
    getNextPageParam: (last, _pages, _param, params) =>
      last.assets?.cursor && !params.includes(last.assets.cursor)
        ? last.assets.cursor
        : undefined,
    staleTime: 60_000,
    gcTime: LIST_SCROLL_SNAPSHOT_TTL,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const { fetchNextPage } = query;
  const loadMore = useCallback(
    () => fetchNextPage({ cancelRefetch: false }),
    [fetchNextPage],
  );
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(
      paginationEnabled && query.hasNextPage && !query.isFetching && !query.isError,
    ),
    loadMore,
  });
  const pages = query.data?.pages;
  const tickers = useMemo(() => pages?.flatMap((page) => page.tickers) ?? [], [pages]);
  useMarketTickerStream(tickers);
  const stories = useMemo(
    () =>
      Object.assign({}, ...(pages?.map((page) => page.storiesBySymbol) ?? [])) as Record<
        string,
        MarketStorySummary[]
      >,
    [pages],
  );
  const tickersByBase = useMemo(
    () =>
      new Map(
        tickers
          .filter(
            (ticker) =>
              ticker.exchange === data.query.exchange &&
              ticker.quote === data.query.quote &&
              ticker.type === 'spot',
          )
          .map((ticker) => [ticker.base, ticker]),
      ),
    [tickers, data.query.exchange, data.query.quote],
  );
  const items = useMemo(
    () =>
      [
        ...new Map(
          pages
            ?.flatMap((page) => page.assets?.items ?? [])
            .map((asset) => [asset.symbol, asset]) ?? [],
        ).values(),
      ].filter((asset) => tickersByBase.has(asset.symbol)),
    [pages, tickersByBase],
  );
  const listRef = useListScrollRestoration({
    queryKey,
    scopeKey: hashKey([data.scope.viewerId]),
    ready: Boolean(query.data),
    itemCount: items.length,
    viewKey: layout,
    restoreEntryKey: getMarketListRestoreEntryKey(location.state),
  });
  if (!query.data)
    return query.isError ? (
      <MarketError retry={() => void query.refetch()} />
    ) : (
      <p role="status" className="py-16 text-center text-sm text-muted-foreground">
        {ui('markets.loadingAssets')}
      </p>
    );
  return (
    <div
      ref={listRef}
      className={cn('@container w-full', layout === 'list' && 'mx-auto max-w-5xl')}
    >
      {layout === 'list' && (
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_2rem] gap-3 border-y border-border-subtle px-1 py-2.5 text-xs text-muted-foreground @min-[760px]:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)_minmax(0,1.9fr)_minmax(0,0.65fr)_2rem] @min-[760px]:gap-5"
        >
          <span>{ui('markets.asset')}</span>
          <span>{ui('markets.priceChange')}</span>
          <span className="hidden @min-[760px]:block">
            {ui('markets.relatedStories')}
          </span>
          <span>{ui('markets.turnoverVolume')}</span>
          <span />
        </div>
      )}
      {items.length === 0 ? (
        <p className="border-y border-border-subtle py-16 text-center text-sm text-muted-foreground">
          {ui(
            data.query.view === 'watchlist' ? 'markets.noWatchlist' : 'markets.noAssets',
          )}
        </p>
      ) : (
        <ul
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 gap-3 @min-[660px]:grid-cols-2 @min-[1000px]:grid-cols-3'
              : 'divide-y divide-border-subtle border-b border-border-subtle'
          }
        >
          {items.map((asset) => (
            <MarketAssetItem
              key={asset.symbol}
              asset={asset}
              layout={layout}
              currency={currency}
              exchangeRates={exchangeRates}
              ticker={tickersByBase.get(asset.symbol)}
              stories={stories[asset.symbol] ?? []}
              data={data}
              bookmarked={bookmarks.includes(asset.symbol)}
              toggle={toggle}
            />
          ))}
        </ul>
      )}
      <div
        ref={sentinelRef}
        className="flex flex-wrap items-center justify-between gap-3 py-4"
      >
        <p className="text-xs text-muted-foreground">
          {ui('markets.assetCount', { count: items.length })}
        </p>
        {query.isFetchingNextPage && (
          <p role="status" className="text-xs text-muted-foreground">
            {ui('markets.loadingAssets')}
          </p>
        )}
      </div>
      {query.isError && (
        <MarketError
          retry={() => void (query.isFetchNextPageError ? loadMore() : query.refetch())}
        />
      )}
    </div>
  );
}
function MarketAssetItem({
  asset,
  ticker: initialTicker,
  stories,
  data,
  bookmarked,
  toggle,
  layout,
  currency,
  exchangeRates,
}: {
  asset: CryptoAsset;
  ticker?: WarehouseTicker;
  stories: MarketStorySummary[];
  data: MarketsAssetsData;
  bookmarked: boolean;
  toggle: (symbol: string) => boolean;
  layout: MarketLayout;
  currency: string;
  exchangeRates: ExchangeRates;
}) {
  const ui = useUiTranslation();
  const { language } = data.scope;
  const navigationState = createMarketDetailNavigationState(useLocation());
  const { exchange, quote } = data.query;
  const ticker = useMarketTicker(
    initialTicker?.market ?? `${exchange}:spot:${asset.symbol}-${quote}`,
    initialTicker,
  );
  const price = ticker?.lastPrice ?? asset.stats?.price;
  const nativeQuote = ticker?.quote ?? asset.stats?.quoteAsset ?? 'USD';
  const converted = convertCurrencyAmount(price, nativeQuote, currency, exchangeRates);
  const priceRef = useMarketPriceAnimation({
    market: ticker?.market,
    currency,
    price: ticker?.lastPrice,
    enabled: converted != null,
  });
  // Keep the amount and its quote from the same source when a venue is unavailable.
  const volume = ticker ? ticker.volume24h : asset.stats?.volume24h;
  const turnover = ticker ? ticker.volumeQuote24h : asset.stats?.volumeQuote24h;
  const convertedTurnover = convertCurrencyAmount(
    turnover,
    nativeQuote,
    currency,
    exchangeRates,
  );
  const activitySource = ticker
    ? marketExchangeName(ticker.exchange, language)
    : ui('markets.aggregateMarket');
  // Venue ticker change can use the UTC daily close. The asset stats provide
  // the rolling 24-hour change; do not label the daily-close change as 24 hours.
  const change = asset.stats?.priceChangePct24h;
  const relatedStories = stories.slice(0, 2).map((story) => {
    const preview = getPostArticlePreview(
      { ...story, i18n: story.i18n as SafePost['i18n'] },
      language,
    );
    return {
      id: story.id,
      text: preview.title || preview.description,
      path: getPostPath(story),
    };
  });
  const path = marketPath(asset.symbol, exchange, quote);
  const grid = layout === 'grid';
  const direction =
    Number.isFinite(change) && change !== 0 ? (change > 0 ? 'up' : 'down') : null;
  return (
    <li
      data-list-item-id={asset.symbol}
      className={cn(
        'grid min-w-0 items-center',
        grid
          ? 'grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-2 rounded-xl border border-border-subtle bg-surface-raised px-4 py-3'
          : 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_2rem] gap-x-3 gap-y-2 px-1 py-3 @min-[760px]:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)_minmax(0,1.9fr)_minmax(0,0.65fr)_2rem] @min-[760px]:gap-x-5',
      )}
    >
      <Link
        to={path}
        state={navigationState}
        className="flex min-w-0 items-center gap-2.5 rounded-md outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MarketAssetLogo asset={asset} />
        <div className="min-w-0">
          <h2
            className="truncate text-sm font-semibold"
            title={marketAssetName(asset, language)}
          >
            {marketAssetName(asset, language)}
          </h2>
          <span className="text-xs text-muted-foreground">{asset.symbol}</span>
        </div>
      </Link>
      <Link
        to={path}
        state={navigationState}
        className={cn(
          'grid h-16 min-w-0 grid-rows-[1.5rem_1rem_1rem] gap-y-1 rounded-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring',
          grid ? 'text-right' : 'text-left',
        )}
      >
        <p
          ref={priceRef}
          className="truncate text-base leading-6 font-semibold tracking-tight"
          title={converted == null ? ui('markets.conversionUnavailable') : undefined}
        >
          {formatConvertedMarketPrice(converted, currency, language)}
        </p>
        <p className="truncate text-[11px] leading-4 text-muted-foreground">
          {formatMarketPrice(price, nativeQuote, language)}
        </p>
        <p
          title={ui('markets.aggregateChange24h')}
          className={cn(
            'flex items-center gap-1 text-xs leading-4',
            grid ? 'justify-end' : 'justify-start',
            direction === 'up'
              ? 'text-positive'
              : direction === 'down'
                ? 'text-negative'
                : 'text-muted-foreground',
          )}
        >
          {direction === 'up' && (
            <FaCaretUp className="size-2 shrink-0" aria-hidden="true" />
          )}
          {direction === 'down' && (
            <FaCaretDown className="size-2 shrink-0" aria-hidden="true" />
          )}
          {formatMarketChange(change, language)}
        </p>
      </Link>
      {!grid && (
        <div className="col-start-3 row-start-1 min-w-0 space-y-1 tabular-nums @min-[760px]:col-start-4">
          <p
            className="truncate text-sm"
            title={`${activitySource} · ${ui('markets.turnover24h')}`}
          >
            {formatMarketActivity(convertedTurnover, currency, language)}
          </p>
          <p
            className="truncate text-[11px] leading-4 text-muted-foreground"
            title={`${activitySource} · ${ui('markets.volume24h')}`}
          >
            {formatMarketActivity(volume, asset.symbol, language)}
          </p>
        </div>
      )}
      <div
        className={
          grid
            ? 'col-span-2 min-w-0'
            : 'col-span-4 flex h-14 min-w-0 items-center pl-12 @min-[760px]:col-span-1 @min-[760px]:col-start-3 @min-[760px]:row-start-1 @min-[760px]:h-16 @min-[760px]:pl-0'
        }
      >
        {relatedStories.length > 0 ? (
          <div className="min-w-0 space-y-0.5">
            {relatedStories.map((story) => (
              <Link
                key={story.id}
                to={story.path}
                title={story.text}
                className="flex min-w-0 items-center gap-1.5 rounded-sm text-xs leading-4 outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate">{story.text}</span>
              </Link>
            ))}
          </div>
        ) : (
          <Link
            to={path}
            state={navigationState}
            className="line-clamp-1 min-w-0 flex-1 text-xs leading-4 text-muted-foreground hover:text-brand-text @min-[660px]:line-clamp-2"
          >
            {ui('markets.exploreAssetStories', { symbol: asset.symbol })}
          </Link>
        )}
      </div>
      <div
        className={
          grid
            ? 'col-span-2 flex min-w-0 items-center justify-between gap-2'
            : 'col-start-4 row-start-1 flex items-center justify-self-end @min-[760px]:col-start-5'
        }
      >
        {grid && (
          <div className="flex min-w-0 flex-1 items-center gap-1 text-xs text-muted-foreground tabular-nums">
            <p
              className="flex min-w-0 items-center gap-1.5"
              title={`${activitySource} · ${ui('markets.turnover24h')}`}
            >
              <span className="truncate">
                {formatMarketActivity(convertedTurnover, currency, language)}
              </span>
            </p>
            <span aria-hidden="true" className="shrink-0 text-muted-foreground">
              ·
            </span>
            <p
              className="flex min-w-0 items-center gap-1.5"
              title={`${activitySource} · ${ui('markets.volume24h')}`}
            >
              <span className="truncate">
                {formatMarketActivity(volume, asset.symbol, language)}
              </span>
            </p>
          </div>
        )}
        <MarketWatchButton symbol={asset.symbol} active={bookmarked} toggle={toggle} />
      </div>
    </li>
  );
}
