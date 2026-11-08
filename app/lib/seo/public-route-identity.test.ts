import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { hashKey } from '@tanstack/react-query';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { PageSeo, type PageSeoProps } from '~/components/page-seo';
import * as detailNavigation from '~/lib/markets/detail-navigation';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';
import * as jsonLd from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';

const routes = [
  ['explore/explore.tsx', '/explore'],
  ['channels/channels.tsx', '/channels'],
  ['channels/channel-detail.tsx', '/channels/crypto'],
  ['markets/markets.tsx', '/markets'],
  ['markets/market-detail.tsx', '/markets/BTC'],
] as const;

const noop = () => null;
const translator = () => (key: string) => key;
const layout = { layout: 'grid', setLayout: noop };

/** Execute the production route with inert loaders and UI dependencies. */
function fixture(route: string, pathname: string, language: string) {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(`../../routes/pages/${route}`, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  );
  const location = { pathname, search: '?sort=latest', hash: '#section' };
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: {
      useCallback: (callback: unknown) => callback,
      useEffect: noop,
      useMemo: (compute: () => unknown) => compute(),
      useState: (initial: unknown) => [initial, noop],
    },
    'react-router': {
      useLocation: () => location,
      useNavigation: () => ({ state: 'idle' }),
      useRevalidator: () => ({ state: 'idle', revalidate: noop }),
      useSearchParams: () => [new URLSearchParams(location.search), noop],
      Link: noop,
    },
    '@tanstack/react-query': {
      hashKey,
      useQueryClient: () => ({ invalidateQueries: noop }),
    },
    '~/components/page-seo': { PageSeo, pageSeoRouteHandle: { pageSeo: true } },
    '~/hooks/use-currency': { useCurrency: () => ['USD'] },
    '~/hooks/use-root-loader-data': {
      __esModule: true,
      default: () => ({ lang: language, user: null }),
    },
    '~/hooks/use-media-query': { useTabletOrDesktopQuery: () => true },
    '~/lib/i18n': { useUiTranslation: translator },
    '~/lib/i18n/translate': {
      createUiTranslator: translator,
      uiLanguage: (value: string) => value,
    },
    '~/lib/channels/curated-channels': { CURATED_CHANNELS: [] },
    '~/lib/channels/channel-presentation': {
      getLocalizedChannelName: () => 'Channel',
      getLocalizedChannelDescription: () => 'Channel description',
      getChannelCategoryLabels: () => [],
    },
    '~/lib/markets/detail-navigation': detailNavigation,
    '~/lib/markets/presentation': { marketAssetName: () => 'Bitcoin' },
    '~/lib/markets/queries': {
      MARKET_ORDERS: [],
      getMarketVenues: () => [],
      getMarketCandleUnit: () => '1h',
    },
    '~/lib/markets/use-market-time-zone': { useMarketTimeZone: () => 'UTC' },
    '~/lib/markets/use-market-watchlist': {
      useMarketWatchlist: () => ({ symbols: [], ready: true, toggle: noop }),
    },
    '~/lib/seo/site-seo': { getSitePageSeoUrl },
    '~/lib/seo/json-ld': jsonLd,
    '~/stores/use-market-view': { useMarketView: () => layout },
    '~/stores/use-post-feed-view': {
      usePostFeedView: (select: (value: typeof layout) => unknown) => select(layout),
    },
  };
  const inertDependency = new Proxy(
    { __esModule: true, default: noop },
    { get: (target, key) => Reflect.get(target, key) ?? noop },
  );
  const module = {
    exports: {} as {
      default: (props: { loaderData: any }) => ReactNode;
      meta: (args: any) => Array<Record<string, unknown>>;
    },
  };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => mocks[name] ?? inertDependency,
    module,
    module.exports,
  );
  const loaderData = {
    currency: 'USD',
    scope: { language, viewerId: null },
    query: route.startsWith('explore/')
      ? ''
      : {
          keyword: '',
          view: 'all',
          symbols: [],
          from: null,
          to: null,
          tab: 'all',
          exchange: 'coinbase',
          quote: 'USD',
        },
    mode: 'browse',
    channel: { id: 'channel', slug: 'crypto', status: 'ACTIVE', categories: [] },
    channels: [],
    highlights: {},
    highlightErrors: [],
    asset: { symbol: 'BTC' },
    tickers: [],
    markers: [],
    errors: {},
    sort: 'recommended',
    filters: {},
    posts: {},
    authors: [],
  };
  return { ...module.exports, loaderData, location };
}

function findPageSeo(tree: ReactNode): ReactElement<PageSeoProps> | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) continue;
    if (child.type === PageSeo) return child as ReactElement<PageSeoProps>;
    const found = findPageSeo(child.props.children);
    if (found) return found;
  }
}

for (const [route, path] of routes) {
  test(`${path} uses its requested identity in PageSeo and route JSON-LD`, () => {
    for (const prefix of ['', '/en', '/ja', '/ko']) {
      const language = prefix.slice(1) || 'ja';
      const pathname = `${prefix}${path}`;
      const page = fixture(route, pathname, language);
      const seo = findPageSeo(page.default({ loaderData: page.loaderData }));
      assert.ok(seo, 'production page must render PageSeo');
      const html = renderToStaticMarkup(seo);
      const expectedUrl = `${BOUTLET_SITE_ORIGIN}${pathname}`;
      assert.equal(html.match(/rel="canonical" href="([^"]+)"/)?.[1], expectedUrl);
      assert.equal(html.match(/property="og:url" content="([^"]+)"/)?.[1], expectedUrl);
      assert.equal(html.match(/name="twitter:url" content="([^"]+)"/)?.[1], expectedUrl);
      const descriptors = page.meta({
        loaderData: page.loaderData,
        location: page.location,
        error: undefined,
      });
      const graph = descriptors[0]['script:ld+json'] as jsonLd.JsonLdNode;
      const node = (graph['@graph'] as jsonLd.JsonLdNode[]).find(
        (value) => value['@id'] === `${expectedUrl}#webpage`,
      );
      assert.ok(node, 'production route graph must match the canonical');
      assert.equal(node.url, expectedUrl);
      assert.equal(node.inLanguage, language);
      assert.doesNotMatch(expectedUrl, /[?#]/);
    }
  });
  test(`${path} suppresses route JSON-LD on errors and missing loader data`, () => {
    const page = fixture(route, `/ko${path}`, 'ko');
    assert.deepEqual(page.meta({ location: page.location }), []);
    assert.deepEqual(
      page.meta({
        location: page.location,
        loaderData: page.loaderData,
        error: new Error('Unavailable'),
      }),
      [],
    );
  });
}

test('localized directory searches and watchlists suppress content graphs', () => {
  const explore = fixture('explore/explore.tsx', '/ko/explore', 'ko');
  assert.deepEqual(
    explore.meta({
      location: explore.location,
      loaderData: { ...explore.loaderData, query: 'search' },
    }),
    [],
  );
  const markets = fixture('markets/markets.tsx', '/ja/markets', 'ja');
  for (const query of [
    { keyword: 'btc', view: 'all' },
    { keyword: '', view: 'watchlist' },
  ]) {
    assert.deepEqual(
      markets.meta({
        location: markets.location,
        loaderData: { ...markets.loaderData, query },
      }),
      [],
    );
  }
});

test('market aliases retain the normalized asset symbol in rendered and graph identities', () => {
  for (const prefix of ['', '/ko']) {
    const page = fixture('markets/market-detail.tsx', `${prefix}/markets/btc`, 'ko');
    const expectedUrl = `${BOUTLET_SITE_ORIGIN}${prefix}/markets/BTC`;
    const seo = findPageSeo(page.default({ loaderData: page.loaderData }));
    assert.ok(seo);
    const html = renderToStaticMarkup(seo);
    assert.equal(html.match(/rel="canonical" href="([^"]+)"/)?.[1], expectedUrl);
    assert.equal(html.match(/property="og:url" content="([^"]+)"/)?.[1], expectedUrl);
    const descriptors = page.meta({
      loaderData: page.loaderData,
      location: page.location,
    });
    const graph = descriptors[0]['script:ld+json'] as jsonLd.JsonLdNode;
    const node = (graph['@graph'] as jsonLd.JsonLdNode[]).find(
      (value) => value['@id'] === `${expectedUrl}#webpage`,
    );
    assert.equal(node?.url, expectedUrl);
  }
});

test('SEO URLs preserve canonical entity paths while excluding query and fragment state', () => {
  assert.equal(
    getSitePageSeoUrl('/markets/BTC?ignored=1#chart', '/ko/markets/btc?watchlist=1#old'),
    `${BOUTLET_SITE_ORIGIN}/ko/markets/BTC`,
  );
  assert.equal(
    getSitePageSeoUrl('/markets/BTC', '/markets/btc?watchlist=1#old'),
    `${BOUTLET_SITE_ORIGIN}/markets/BTC`,
  );
  const channelPath = `/channels/${encodeURIComponent('시장 & 이야기')}`;
  assert.equal(
    getSitePageSeoUrl(channelPath, '/ja/channels/alias?sort=latest#feed'),
    `${BOUTLET_SITE_ORIGIN}/ja${channelPath}`,
  );
});
