import assert from 'node:assert/strict';
import { it } from 'node:test';

import { data } from 'react-router';

import type { MarketMixedPage } from '~/lib/markets/mixed-feed.types';
import * as queries from '~/lib/markets/queries';

import { loadModule } from '../../../../tests/helpers/load-module';

function fixture({ language = 'ko', currency = 'KRW' } = {}) {
  const scope = { viewerId: 'viewer-a', language };
  let selectedCurrency = currency;
  const mixed: MarketMixedPage = {
    items: [],
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
    nextCursor: 'next-mixed',
    snapshotId: 'snapshot-a',
    expiresAt: Date.now() + 1800000,
    fetchedAt: Date.now(),
  };
  const calls: { kind: string; args: any }[] = [];
  let failure: Error | undefined;
  const controller = loadModule<typeof import('./markets.controller')>(
    new URL('./markets.controller.ts', import.meta.url),
    {
      'react-router': { data },
      '~/.server/lib/request-context': {
        getRequestContext: () => ({
          getTheme: () => 'light',
          getCurrency: () => selectedCurrency,
        }),
      },
      '~/.server/services/logs/error-log.service': {
        withControllerErrorLog: (_: unknown, handler: unknown) => handler,
        reportControllerError: () => {},
      },
      '~/.server/services/markets/mixed-feed.service': {
        loadMarketMixedPage: async (args: unknown) => {
          calls.push({ kind: 'mixed', args });
          if (failure) throw failure;
          return mixed;
        },
      },
      '~/.server/services/markets/posts.service': {
        loadMarketPosts: async (args: unknown) => {
          calls.push({ kind: 'posts', args });
          return { items: [], nextCursor: null };
        },
        loadMarketPostMarkers: async () => [],
        loadMarketRowStories: async () => ({}),
      },
      '~/.server/services/markets/warehouse.service': {
        loadListedMarketDirectory: async (query: unknown) => {
          calls.push({ kind: 'directory', args: query });
          return { assets: { items: [], cursor: null }, tickers: [] };
        },
        loadMarketAsset: async () => ({ symbol: 'BTC', slug: 'bitcoin' }),
        loadMarketTickers: async () => [],
        loadMarketNews: async (args: unknown) => {
          calls.push({ kind: 'news', args });
          return { items: [], cursor: null };
        },
        MarketWarehouseError: class extends Error {},
      },
      '~/.server/services/posts/home-posts.dto': {
        PRIVATE_LIST_HEADERS: { 'Cache-Control': 'private, no-store' },
      },
      '~/.server/services/posts/home-posts.service': {
        getHomePostsScope: async () => scope,
      },
      '~/lib/markets/queries': queries,
    },
  );
  const args = (search = '', signal?: AbortSignal) =>
    ({
      request: new Request(`https://boutlet.test/markets/BTC${search}`, { signal }),
      params: { symbol: 'BTC' },
      context: {},
    }) as unknown as Parameters<typeof controller.marketStoriesLoader>[0];
  return {
    controller,
    args,
    calls,
    mixed,
    scope,
    setCurrency: (value: string) => {
      selectedCurrency = value;
    },
    fail: (error: Error) => {
      failure = error;
    },
  };
}

it('SSR and the All resource use one canonical mixed page with current scope, range and cursor', async () => {
  const f = fixture();
  const first = (await f.controller.marketDetailLoader(f.args('?tab=all'))) as ReturnType<
    typeof data<any>
  >;
  assert.equal(first.data.mixed, f.mixed);
  assert.equal(first.data.posts, null);
  assert.equal(first.data.news, null);
  assert.equal(first.data.errors.mixed, false);
  assert.equal(f.calls.filter((call) => call.kind === 'posts').length, 0);
  assert.equal(
    f.calls.filter((call) => call.kind === 'news').length,
    1,
    'only the independent chart markers read news',
  );
  f.calls.length = 0;
  const next = (await f.controller.marketStoriesLoader(
    f.args('?tab=all&mixedCursor=opaque&from=1793836800000&to=1793840400000'),
  )) as ReturnType<typeof data<any>>;
  assert.equal(next.data.mixed, f.mixed);
  assert.equal(next.init?.headers?.['Cache-Control'], 'private, no-store');
  assert.equal(f.calls.length, 1);
  assert.deepEqual(
    {
      ...f.calls[0].args,
      signal: undefined,
      range: { from: f.calls[0].args.range.from, to: f.calls[0].args.range.to },
    },
    {
      scope: f.scope,
      symbol: 'BTC',
      cursor: 'opaque',
      signal: undefined,
      theme: 'light',
      range: { from: 1793836800000, to: 1793840400000 },
    },
  );
});

it('SSR and resource loaders choose defaults from fiat independently of interface language', async () => {
  const defaults = [
    { language: 'ko', currency: 'JPY', exchange: 'bitbank', quote: 'JPY' },
    { language: 'ja', currency: 'USD', exchange: 'coinbase', quote: 'USD' },
    { language: 'en', currency: 'KRW', exchange: 'upbit', quote: 'KRW' },
  ];
  for (const { language, currency, exchange, quote } of defaults) {
    const f = fixture({ language, currency });
    for (const loader of [f.controller.marketsLoader, f.controller.marketsAssetsLoader]) {
      f.calls.length = 0;
      const result = (await loader(f.args())) as ReturnType<typeof data<any>>;
      assert.equal(result.data.currency, currency);
      assert.equal(result.data.scope.language, language);
      assert.deepEqual(
        { exchange: result.data.query.exchange, quote: result.data.query.quote },
        { exchange, quote },
      );
      const directory = f.calls.find((call) => call.kind === 'directory');
      assert.equal(directory?.args.exchange, exchange);
      assert.equal(directory?.args.quote, quote);
      assert.equal(result.init?.headers?.['Cache-Control'], 'private, no-store');
    }
    for (const loader of [
      f.controller.marketDetailLoader,
      f.controller.marketStoriesLoader,
    ]) {
      const result = (await loader(f.args('?tab=all'))) as ReturnType<typeof data<any>>;
      assert.equal(result.data.scope.language, language);
      assert.deepEqual(
        { exchange: result.data.query.exchange, quote: result.data.query.quote },
        { exchange, quote },
      );
    }
  }
});

it('fiat changes update implicit defaults while explicit paginated venue choices remain selected', async () => {
  const f = fixture({ language: 'ko', currency: 'KRW' });
  for (const [currency, exchange, quote] of [
    ['KRW', 'upbit', 'KRW'],
    ['JPY', 'bitbank', 'JPY'],
    ['USD', 'coinbase', 'USD'],
  ]) {
    f.setCurrency(currency);
    const implicit = (await f.controller.marketsLoader(f.args())) as ReturnType<
      typeof data<any>
    >;
    assert.deepEqual(
      { exchange: implicit.data.query.exchange, quote: implicit.data.query.quote },
      { exchange, quote },
    );
    const explicit = (await f.controller.marketsAssetsLoader(
      f.args(
        '?exchange=binance&quote=USDT&cursor=page-2&keyword=coin&view=watchlist&symbols=BTC',
      ),
    )) as ReturnType<typeof data<any>>;
    assert.equal(explicit.data.currency, currency);
    assert.deepEqual(explicit.data.query, {
      exchange: 'binance',
      quote: 'USDT',
      cursor: 'page-2',
      keyword: 'coin',
      orderBy: 'volume',
      view: 'watchlist',
      symbols: ['BTC'],
    });
    const selectedDetail = (await f.controller.marketDetailLoader(
      f.args('?exchange=binance&quote=USDT&tab=posts'),
    )) as ReturnType<typeof data<any>>;
    assert.equal(selectedDetail.data.currency, currency);
    assert.equal(selectedDetail.data.query.exchange, 'binance');
    assert.equal(selectedDetail.data.query.quote, 'USDT');
  }
});

it('individual tabs fetch only their requested source and never consume a mixed snapshot', async () => {
  const f = fixture();
  for (const tab of ['posts', 'news']) {
    f.calls.length = 0;
    const result = (await f.controller.marketStoriesLoader(
      f.args(`?tab=${tab}`),
    )) as ReturnType<typeof data<any>>;
    assert.deepEqual(
      f.calls.map((call) => call.kind),
      [tab],
    );
    assert.equal(result.data.mixed, null);
    assert.ok(result.data[tab]);
  }
});

it('an expired cursor is a private 409 rather than an empty page or a fresh list', async () => {
  const f = fixture();
  f.fail(Object.assign(new Error('expired'), { status: 409 }));
  for (const loader of [
    f.controller.marketStoriesLoader,
    f.controller.marketDetailLoader,
  ]) {
    let response: Response | undefined;
    await assert.rejects(
      loader(f.args('?tab=all&mixedCursor=expired')),
      (error: unknown) => {
        assert.ok(error instanceof Response);
        assert.equal(error.status, 409);
        assert.equal(error.headers.get('Cache-Control'), 'private, no-store');
        response = error;
        return true;
      },
    );
    assert.deepEqual(await response!.json(), { message: 'MARKET_MIXED_CURSOR_EXPIRED' });
  }
});

it('upstream failure remains an explicit mixed error and cancellation is never cached as exhaustion', async () => {
  const f = fixture();
  f.fail(Object.assign(new Error('unavailable'), { status: 503 }));
  const result = (await f.controller.marketStoriesLoader(
    f.args('?tab=all'),
  )) as ReturnType<typeof data<any>>;
  assert.equal(result.data.errors.mixed, true);
  assert.equal(result.data.mixed, null);
  assert.equal(result.data.errors.posts, false);
  assert.equal(result.data.errors.news, false);
  const abort = new AbortController();
  abort.abort();
  f.calls.length = 0;
  await assert.rejects(
    f.controller.marketStoriesLoader(f.args('?tab=all', abort.signal)),
    { name: 'AbortError' },
  );
  assert.equal(f.calls.length, 0);
});
