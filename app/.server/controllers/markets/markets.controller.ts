import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { loadMarketMixedPage } from '~/.server/services/markets/mixed-feed.service';
import {
  loadMarketPostMarkers,
  loadMarketPosts,
  loadMarketRowStories,
} from '~/.server/services/markets/posts.service';
import {
  loadListedMarketDirectory,
  loadMarketAsset,
  loadMarketNews,
  loadMarketTickers,
  MarketWarehouseError,
} from '~/.server/services/markets/warehouse.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import {
  getMarketDetailQuery,
  getMarketListQuery,
  normalizeMarketSymbol,
} from '~/lib/markets/queries';
import type {
  MarketDetailData,
  MarketDetailQuery,
  MarketsAssetsData,
  MarketStoriesData,
} from '~/lib/markets/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

function createPartialLoader(args: LoaderFunctionArgs, operation: string) {
  return async <T>(section: string, load: () => Promise<T>): Promise<T | null> => {
    try {
      const result = await load();
      args.request.signal.throwIfAborted();
      return result;
    } catch (error) {
      args.request.signal.throwIfAborted();
      void reportControllerError(error, {
        ...args,
        kind: 'loader',
        operation: `${operation}.${section}`,
      });
      return null;
    }
  };
}

async function assetData(
  args: LoaderFunctionArgs,
  scope: HomePostsScope,
): Promise<MarketsAssetsData> {
  const currency = getRequestContext(args.context).getCurrency();
  const query = getMarketListQuery(new URL(args.request.url).searchParams, currency);
  const partial = createPartialLoader(args, 'marketsAssetsLoader');
  const directory = await partial('assets', () =>
    loadListedMarketDirectory(query, args.request.signal),
  );
  const symbols = directory?.assets.items.map((asset) => asset.symbol) ?? [];
  const storiesBySymbol = await partial('stories', () =>
    loadMarketRowStories(scope, symbols, args.request.signal),
  );
  return {
    scope,
    currency,
    query,
    assets: directory?.assets ?? null,
    tickers: directory?.tickers ?? [],
    storiesBySymbol: storiesBySymbol ?? {},
    errors: {
      assets: directory === null,
      tickers: directory === null,
      stories: storiesBySymbol === null,
    },
  };
}

function getSymbol(args: LoaderFunctionArgs) {
  const symbol = normalizeMarketSymbol(args.params.symbol);
  const slug = new URL(args.request.url).searchParams.get('assetSlug');
  if (!symbol || (slug !== null && !/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)))
    throw new Response('Market not found', {
      status: 404,
      headers: PRIVATE_LIST_HEADERS,
    });
  return symbol;
}

async function storiesData(
  args: LoaderFunctionArgs,
  scope: HomePostsScope,
  symbol: string,
  query: MarketDetailQuery,
): Promise<MarketStoriesData> {
  args.request.signal.throwIfAborted();
  const partial = createPartialLoader(args, 'marketStoriesLoader');
  const theme = getRequestContext(args.context).getTheme() ?? 'dark';
  if (query.tab === 'all') {
    let mixed;
    try {
      mixed = await loadMarketMixedPage({
        scope,
        symbol,
        range: query,
        cursor: query.mixedCursor,
        signal: args.request.signal,
        theme,
      });
      args.request.signal.throwIfAborted();
    } catch (error) {
      args.request.signal.throwIfAborted();
      if (error && typeof error === 'object' && 'status' in error && error.status === 409)
        throw Response.json(
          { message: 'MARKET_MIXED_CURSOR_EXPIRED' },
          { status: 409, headers: PRIVATE_LIST_HEADERS },
        );
      void reportControllerError(error, {
        ...args,
        kind: 'loader',
        operation: 'marketStoriesLoader.mixed',
      });
      mixed = null;
    }
    return {
      scope,
      query,
      mixed,
      posts: null,
      news: null,
      errors: { posts: false, news: false, mixed: mixed === null },
    };
  }
  const loadPosts = query.tab === 'posts';
  const loadNews = query.tab === 'news';
  const [posts, news] = await Promise.all([
    loadPosts
      ? partial('posts', () =>
          loadMarketPosts({
            scope,
            symbol,
            range: query,
            cursor: query.postsCursor,
            signal: args.request.signal,
            theme,
          }),
        )
      : null,
    loadNews
      ? partial('news', () =>
          loadMarketNews({
            symbol,
            language: scope.language,
            range: query,
            cursor: query.newsCursor,
            signal: args.request.signal,
          }),
        )
      : null,
  ]);
  return {
    scope,
    query,
    posts,
    news,
    mixed: null,
    errors: { posts: loadPosts && posts === null, news: loadNews && news === null },
  };
}

export const marketsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketsLoader' },
  async (args: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(args.context));
    return data(await assetData(args, scope), { headers: PRIVATE_LIST_HEADERS });
  },
);

export const marketsAssetsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketsAssetsLoader' },
  async (args: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(args.context));
    return data(await assetData(args, scope), { headers: PRIVATE_LIST_HEADERS });
  },
);

export const marketDetailLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketDetailLoader' },
  async (args: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(args.context));
    const symbol = getSymbol(args);
    const currency = getRequestContext(args.context).getCurrency();
    const query = getMarketDetailQuery(new URL(args.request.url).searchParams, currency);
    const partial = createPartialLoader(args, 'marketDetailLoader');
    let asset;
    try {
      asset = await loadMarketAsset(symbol, args.request.signal, query.assetSlug);
    } catch (error) {
      args.request.signal.throwIfAborted();
      if (error instanceof MarketWarehouseError && error.status === 404) {
        throw new Response('Market not found', {
          status: 404,
          headers: PRIVATE_LIST_HEADERS,
        });
      }
      throw error;
    }
    const [tickers, stories, postMarkers, recentNews] = await Promise.all([
      partial('tickers', () =>
        loadMarketTickers([symbol], args.request.signal, undefined, query.assetSlug),
      ),
      storiesData(args, scope, symbol, query),
      partial('markers', () => loadMarketPostMarkers(scope, symbol, args.request.signal)),
      // Keep markers anchored to the overview even when a time range is selected.
      partial('newsMarkers', () =>
        loadMarketNews({
          symbol,
          language: scope.language,
          range: { from: null, to: null },
          limit: 100,
          signal: args.request.signal,
        }),
      ),
    ]);
    const result: MarketDetailData = {
      ...stories,
      currency,
      asset,
      tickers: tickers ?? [],
      markers: [
        ...(postMarkers ?? []),
        ...(recentNews?.items ?? []).map((news) => ({
          id: news.id,
          kind: 'news' as const,
          publishedAt: news.publishedAt,
        })),
      ],
      errors: {
        ...stories.errors,
        tickers: tickers === null,
        markers: postMarkers === null || recentNews === null,
      },
    };
    return data(result, { headers: PRIVATE_LIST_HEADERS });
  },
);

export const marketStoriesLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketStoriesLoader' },
  async (args: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(args.context));
    const currency = getRequestContext(args.context).getCurrency();
    const query = getMarketDetailQuery(new URL(args.request.url).searchParams, currency);
    return data(await storiesData(args, scope, getSymbol(args), query), {
      headers: PRIVATE_LIST_HEADERS,
    });
  },
);
