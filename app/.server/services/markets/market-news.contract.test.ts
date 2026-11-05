import assert from 'node:assert/strict';
import { it } from 'node:test';

import { data } from 'react-router';

import { withTimeoutSignal } from '~/lib/fetch';
import * as listedAssets from '~/lib/markets/listed-assets';
import * as queries from '~/lib/markets/queries';
import * as venueVolume from '~/lib/markets/venue-volume';

import {
  newsArticleFixture,
  newsCursorFixture,
} from '../../../../tests/fixtures/warehouse-news';
import { loadModule } from '../../../../tests/helpers/load-module';

function fixture() {
  const calls: { url: URL; init: RequestInit }[] = [];
  const article = newsArticleFixture();
  const payload = { items: [article], cursor: newsCursorFixture };
  const scope = { viewerId: null, language: 'ja-JP' };
  const signal = new AbortController().signal;
  const warehouse = loadModule<typeof import('./warehouse.service')>(
    new URL('./warehouse.service.ts', import.meta.url),
    {
      '~/.server/lib/utils': { env: () => 'fixture-key' },
      '~/lib/fetch': { withTimeoutSignal },
      '~/lib/markets/listed-assets': listedAssets,
      '~/lib/markets/queries': queries,
      '~/lib/markets/venue-volume': venueVolume,
    },
  );
  const controller = loadModule<
    typeof import('../../controllers/markets/markets.controller')
  >(new URL('../../controllers/markets/markets.controller.ts', import.meta.url), {
    'react-router': { data },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({ getTheme: () => 'dark' }),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_info: unknown, handler: unknown) => handler,
      reportControllerError: () => {},
    },
    '~/.server/services/markets/mixed-feed.service': {
      loadMarketMixedPage: async () => {
        throw new Error('mixed unavailable');
      },
    },
    '~/.server/services/markets/posts.service': {
      loadMarketPosts: async () => ({ items: [{ id: 'post-1' }], nextCursor: null }),
      loadMarketPostMarkers: async () => [],
    },
    '~/.server/services/markets/warehouse.service': {
      ...warehouse,
      loadMarketAsset: async () => ({ slug: 'bitcoin', symbol: 'BTC' }),
      loadMarketTickers: async () => [],
    },
    '~/.server/services/posts/home-posts.dto': {
      PRIVATE_LIST_HEADERS: { 'Cache-Control': 'private, no-store' },
    },
    '~/.server/services/posts/home-posts.service': {
      getHomePostsScope: async () => scope,
    },
    '~/lib/markets/queries': queries,
  });
  const proxy = loadModule<typeof import('../../../routes/apis/markets/stories')>(
    new URL('../../../routes/apis/markets/stories.ts', import.meta.url),
    { '~/.server/controllers/markets/markets.controller': controller },
  );
  const fetch = async (url: URL, init: RequestInit) => {
    calls.push({ url, init });
    return Response.json(payload);
  };
  return { calls, article, payload, scope, signal, warehouse, controller, proxy, fetch };
}

it('direct market Warehouse requests retain flat news, translated locale, range and opaque cursor', async (t) => {
  const f = fixture();
  t.mock.method(globalThis, 'fetch', f.fetch);
  const from = Date.parse('2026-11-05T00:00:00Z');
  const to = from + 3600000;
  for (const [language, lang] of [
    ['ja-JP', 'ja'],
    ['ko-KR', 'ko'],
    ['en-US', 'en'],
  ]) {
    const result = await f.warehouse.loadMarketNews({
      symbol: 'BTC',
      language,
      range: { from, to },
      cursor: newsCursorFixture,
      signal: f.signal,
    });
    assert.deepEqual(result, f.payload);
    assert.equal(result.items[0].summaryJa, '日本語の記事要約');
    assert.equal(result.items[0].sourceLink, f.article.sourceLink);
    const { url, init } = f.calls.at(-1)!;
    assert.equal(url.pathname, '/v1/socials/news');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      orderBy: 'desc',
      symbols: 'BTC',
      lang,
      from: String(from),
      to: String(to - 1),
      cursor: newsCursorFixture,
      limit: '20',
    });
    assert.equal(new Headers(init.headers).get('X-API-Key'), 'fixture-key');
    assert.equal(init.signal.aborted, false);
  }
});

it('initial SSR and the active news proxy preserve flat articles and pagination without leaking credentials', async (t) => {
  const f = fixture();
  t.mock.method(globalThis, 'fetch', f.fetch);
  const args = {
    request: new Request(
      `https://boutlet.test/markets/BTC?tab=news&newsCursor=${newsCursorFixture}`,
    ),
    params: { symbol: 'BTC' },
    context: {},
  } as unknown as Parameters<typeof f.controller.marketDetailLoader>[0];
  const initial = (await f.controller.marketDetailLoader(args)) as ReturnType<
    typeof data<any>
  >;
  assert.deepEqual(initial.data.news, f.payload);
  assert.equal(initial.data.posts, null);
  assert.equal(initial.data.errors.news, false);
  assert.deepEqual(initial.data.markers, [
    { id: f.article.id, kind: 'news', publishedAt: f.article.publishedAt },
  ]);
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].url.searchParams.get('limit'), '100');
  assert.equal(f.calls[1].url.searchParams.has('cursor'), false);
  assert.equal(f.calls[1].url.searchParams.has('from'), false);
  assert.equal(f.calls[1].url.searchParams.has('to'), false);
  const response = (await f.proxy.loader({
    ...args,
    request: new Request(
      `https://boutlet.test/resources/markets/BTC/stories?tab=news&newsCursor=${newsCursorFixture}`,
    ),
  })) as ReturnType<typeof data<any>>;
  assert.deepEqual(response.data.news, f.payload);
  assert.equal(response.data.posts, null);
  assert.equal(response.data.scope.language, 'ja-JP');
  assert.equal(response.init.headers['Cache-Control'], 'private, no-store');
  assert.equal(JSON.stringify(response).includes('fixture-key'), false);
  assert.equal(f.calls.at(-1).url.searchParams.get('cursor'), newsCursorFixture);
});

it('Warehouse failure remains a news-only partial error and aborted requests never hit the network', async (t) => {
  const f = fixture();
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: 'offline' }, { status: 503 }),
  );
  const response = (await f.controller.marketStoriesLoader({
    request: new Request('https://boutlet.test/resources/markets/BTC/stories?tab=news'),
    params: { symbol: 'BTC' },
    context: {},
  } as unknown as Parameters<typeof f.controller.marketStoriesLoader>[0])) as ReturnType<
    typeof data<any>
  >;
  assert.equal(response.data.news, null);
  assert.equal(response.data.errors.news, true);
  assert.equal(response.data.errors.posts, false);
  assert.equal(response.data.posts, null);
  const aborted = new AbortController();
  aborted.abort();
  t.mock.method(globalThis, 'fetch', async () =>
    assert.fail('aborted request reached network'),
  );
  await assert.rejects(
    f.warehouse.loadMarketNews({
      symbol: 'BTC',
      language: 'en',
      range: { from: null, to: null },
      signal: aborted.signal,
    }),
  );
});
