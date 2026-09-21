import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import {
  loadMarketPostMarkers,
  loadMarketPosts,
  loadMarketRowStories,
} from '~/.server/services/markets/posts.service';
import {
  loadMarketAsset,
  loadMarketAssets,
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
  MarketsData,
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
  const query = getMarketListQuery(
    new URL(args.request.url).searchParams,
    scope.language,
  );
  const partial = createPartialLoader(args, 'marketsAssetsLoader');
  const assets = await partial('assets', () =>
    loadMarketAssets(query, args.request.signal),
  );
  const symbols = assets?.items.map((asset) => asset.symbol) ?? [];
  const [tickers, storiesBySymbol] = await Promise.all([
    partial('tickers', () => loadMarketTickers(symbols, args.request.signal)),
    partial('stories', () => loadMarketRowStories(scope, symbols, args.request.signal)),
  ]);
  return {
    scope,
    query,
    assets,
    tickers: tickers ?? [],
    storiesBySymbol: storiesBySymbol ?? {},
    errors: {
      assets: assets === null,
      tickers: tickers === null,
      stories: storiesBySymbol === null,
    },
  };
}

function getSymbol(args: LoaderFunctionArgs) {
  const symbol = normalizeMarketSymbol(args.params.symbol);
  if (!symbol)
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
  onlyActiveTab = false,
): Promise<MarketStoriesData> {
  const partial = createPartialLoader(args, 'marketStoriesLoader');
  const theme = getRequestContext(args.context).getTheme() ?? 'dark';
  const loadPosts = !onlyActiveTab || query.tab === 'posts';
  const loadNews = !onlyActiveTab || query.tab === 'news';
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
    errors: { posts: loadPosts && posts === null, news: loadNews && news === null },
  };
}

export const marketsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketsLoader' },
  async (args: LoaderFunctionArgs) => {
    const ctx = getRequestContext(args.context);
    const scope = await getHomePostsScope(ctx);
    const partial = createPartialLoader(args, 'marketsLoader');
    const [assets, posts] = await Promise.all([
      assetData(args, scope),
      partial('posts', () =>
        loadMarketPosts({
          scope,
          signal: args.request.signal,
          theme: ctx.getTheme() ?? 'dark',
        }),
      ),
    ]);
    const result: MarketsData = {
      ...assets,
      scope,
      posts,
      errors: { ...assets.errors, posts: posts === null },
    };
    return data(result, { headers: PRIVATE_LIST_HEADERS });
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
    const query = getMarketDetailQuery(
      new URL(args.request.url).searchParams,
      scope.language,
    );
    const partial = createPartialLoader(args, 'marketDetailLoader');
    let asset;
    try {
      asset = await loadMarketAsset(symbol, args.request.signal);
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
      partial('tickers', () => loadMarketTickers([symbol], args.request.signal)),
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
    const query = getMarketDetailQuery(
      new URL(args.request.url).searchParams,
      scope.language,
    );
    return data(await storiesData(args, scope, getSymbol(args), query, true), {
      headers: PRIVATE_LIST_HEADERS,
    });
  },
);

export const marketPostsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'marketPostsLoader' },
  async (args: LoaderFunctionArgs) => {
    const ctx = getRequestContext(args.context);
    const scope = await getHomePostsScope(ctx);
    const query = getMarketListQuery(
      new URL(args.request.url).searchParams,
      scope.language,
    );
    const partial = createPartialLoader(args, 'marketPostsLoader');
    const posts = await partial('posts', () =>
      loadMarketPosts({
        scope,
        cursor: query.cursor,
        signal: args.request.signal,
        theme: ctx.getTheme() ?? 'dark',
      }),
    );
    return data(
      { scope, posts, errors: { posts: posts === null } },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);
