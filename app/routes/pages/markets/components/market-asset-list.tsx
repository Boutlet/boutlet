import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { requestMarketResource } from '~/lib/markets/market-request';
import {
  formatMarketChange,
  formatMarketPrice,
  marketAssetName,
  marketPath,
} from '~/lib/markets/presentation';
import type {
  MarketsAssetsData,
  MarketsData,
  MarketStorySummary,
} from '~/lib/markets/types';
import { useMarketTicker, useMarketTickerStream } from '~/lib/markets/use-market-tickers';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import { MarketAssetLogo, MarketError, MarketWatchButton } from './market-controls';

export function MarketAssetList({
  data,
  bookmarks,
  toggle,
}: {
  data: MarketsData;
  bookmarks: string[];
  toggle: (symbol: string) => boolean;
}) {
  const ui = useUiTranslation();
  const query = useInfiniteQuery({
    queryKey: ['markets', 'assets', data.scope, data.query],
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
    retry: false,
    refetchOnWindowFocus: false,
  });
  const pages = query.data?.pages;
  const tickers = useMemo(() => pages?.flatMap((page) => page.tickers) ?? [], [pages]);
  useMarketTickerStream(tickers);
  const items = useMemo(
    () => [
      ...new Map(
        pages
          ?.flatMap((page) => page.assets?.items ?? [])
          .map((asset) => [asset.symbol, asset]) ?? [],
      ).values(),
    ],
    [pages],
  );
  const stories = useMemo(
    () =>
      Object.assign({}, ...(pages?.map((page) => page.storiesBySymbol) ?? [])) as Record<
        string,
        MarketStorySummary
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
  if (!query.data)
    return query.isError ? (
      <MarketError retry={() => void query.refetch()} />
    ) : (
      <p role="status" className="py-16 text-center text-sm text-muted-foreground">
        {ui('markets.loadingAssets')}
      </p>
    );
  return (
    <div>
      <div
        aria-hidden="true"
        className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_2rem] gap-5 border-y border-border-subtle px-2 py-4 text-xs text-muted-foreground @min-[780px]:grid"
      >
        <span>{ui('markets.asset')}</span>
        <span>{ui('markets.priceChange')}</span>
        <span>{ui('markets.relatedStories')}</span>
        <span />
      </div>
      {items.length === 0 ? (
        <p className="border-y border-border-subtle py-16 text-center text-sm text-muted-foreground">
          {ui(
            data.query.view === 'watchlist' ? 'markets.noWatchlist' : 'markets.noAssets',
          )}
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle border-b border-border-subtle">
          {items.map((asset) => (
            <MarketAssetRow
              key={asset.symbol}
              asset={asset}
              ticker={tickersByBase.get(asset.symbol)}
              story={stories[asset.symbol]}
              data={data}
              bookmarked={bookmarks.includes(asset.symbol)}
              toggle={toggle}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <p className="text-xs text-muted-foreground">
          {ui('markets.assetCount', { count: items.length })}
        </p>
        {query.hasNextPage && (
          <Button
            size="sm"
            appearance="outline"
            tone="neutral"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
          >
            {ui('markets.moreAssets')}
          </Button>
        )}
      </div>
      {query.isError && <MarketError retry={() => void query.refetch()} />}
    </div>
  );
}
function MarketAssetRow({
  asset,
  ticker: initialTicker,
  story,
  data,
  bookmarked,
  toggle,
}: {
  asset: CryptoAsset;
  ticker?: WarehouseTicker;
  story?: MarketStorySummary;
  data: MarketsData;
  bookmarked: boolean;
  toggle: (symbol: string) => boolean;
}) {
  const ui = useUiTranslation();
  const { language } = data.scope;
  const { exchange, quote } = data.query;
  const ticker = useMarketTicker(
    initialTicker?.market ?? `${exchange}:spot:${asset.symbol}-${quote}`,
    initialTicker,
  );
  const price = ticker?.lastPrice ?? asset.stats?.price;
  const change = ticker?.lastPriceChangePercent ?? asset.stats?.priceChangePct24h;
  const preview = story
    ? getPostArticlePreview({ ...story, i18n: story.i18n as SafePost['i18n'] }, language)
    : null;
  const path = marketPath(asset.symbol, exchange, quote);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_2rem] items-center gap-x-3 gap-y-3 px-1 py-5 @min-[780px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_2rem] @min-[780px]:gap-x-5 @min-[780px]:py-6">
      <Link
        to={path}
        className="flex min-w-0 items-center gap-3 rounded-md outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MarketAssetLogo asset={asset} />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold sm:text-base">
            {marketAssetName(asset, language)}
          </h2>
          <span className="text-xs text-muted-foreground">{asset.symbol}</span>
        </div>
      </Link>
      <Link
        to={path}
        className="space-y-1 text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[780px]:text-left"
      >
        <p className="text-sm font-medium sm:text-base">
          {formatMarketPrice(
            price,
            ticker?.quote ?? asset.stats?.quoteAsset ?? 'USD',
            language,
          )}
        </p>
        <p
          className={`text-xs ${change && change > 0 ? 'text-brand-text' : change && change < 0 ? 'text-danger-text' : 'text-muted-foreground'}`}
        >
          {formatMarketChange(change, language)}{' '}
          <span className="text-muted-foreground">
            {ui(ticker ? 'markets.exchangeChange' : 'markets.change24h')}
          </span>
        </p>
        {!ticker && (
          <p className="text-[10px] text-muted-foreground">
            {ui('markets.aggregatePrice')}
          </p>
        )}
      </Link>
      <div className="col-start-3 row-start-1 justify-self-end @min-[780px]:col-start-4">
        <MarketWatchButton symbol={asset.symbol} active={bookmarked} toggle={toggle} />
      </div>
      <div className="col-span-3 pl-13 @min-[780px]:col-span-1 @min-[780px]:col-start-3 @min-[780px]:row-start-1 @min-[780px]:pl-0">
        {story && preview ? (
          <Link
            to={`/posts/${story.id}`}
            className="block space-y-1 rounded-sm text-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-[11px] text-muted-foreground">
              {ui('markets.relatedPost')}
            </span>
            <p className="line-clamp-2 leading-relaxed">
              {preview.title || preview.description}
            </p>
          </Link>
        ) : (
          <Link to={path} className="text-xs text-muted-foreground hover:text-brand-text">
            {ui('markets.exploreAssetStories', { symbol: asset.symbol })}
          </Link>
        )}
      </div>
    </li>
  );
}
