import assert from 'node:assert/strict';
import { it } from 'node:test';

import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

import * as currency from '~/lib/currency/exchange-rates';
import * as presentation from '~/lib/markets/presentation';
import {
  type MarketLiveTicker,
  mergeMarketTickers,
  normalizeMarketTicker,
} from '~/lib/markets/ticker-stream';
import type { MarketsAssetsData } from '~/lib/markets/types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import { loadModule } from '../../../../../tests/helpers/load-module';

const initialTicker: WarehouseTicker = {
  market: 'upbit:spot:BTC-KRW',
  exchange: 'upbit',
  type: 'spot',
  pair: 'BTC-KRW',
  base: 'BTC',
  quote: 'KRW',
  lastPrice: 100,
  updatedAt: '2026-11-06T00:00:00Z',
  lastPriceChange: 0.21,
  lastPriceChangePercent: 0.21,
  volume24h: 10,
  volumeQuote24h: 1000,
};
const asset = {
  slug: 'bitcoin',
  symbol: 'BTC',
  name: 'Bitcoin',
  stats: {
    price: 100,
    quoteAsset: 'KRW',
    priceChangePct24h: -5.02,
    volume24h: 10,
    volumeQuote24h: 1000,
  },
} as CryptoAsset;

function fixture(ticker = initialTicker) {
  let live: Record<string, MarketLiveTicker> = {};
  const mocks: Record<string, unknown> = {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    '@tanstack/react-query': {
      hashKey: JSON.stringify,
      useInfiniteQuery: (options: { initialData: unknown }) => ({
        data: options.initialData,
      }),
    },
    'react-icons/fa': {
      FaCaretUp: () => <svg data-direction="up" />,
      FaCaretDown: () => <svg data-direction="down" />,
    },
    'react-router': {
      useLocation: () => ({ pathname: '/markets', search: '?exchange=upbit&quote=KRW' }),
      Link: ({
        to,
        children,
        className,
      }: {
        to: string;
        children: React.ReactNode;
        className?: string;
      }) => (
        <a href={to} className={className}>
          {children}
        </a>
      ),
    },
    'tailwind-variants': {
      cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    },
    '~/components/domain/post/post-item/utils/post-article-preview': {},
    '~/hooks/use-currency': { useCurrency: () => ['KRW'] },
    '~/hooks/use-exchange-rates': { useExchangeRates: () => ({}) },
    '~/hooks/use-infinite-list-sentinel': { useInfiniteListSentinel: () => undefined },
    '~/hooks/use-list-scroll-restoration': { useListScrollRestoration: () => undefined },
    '~/lib/currency/exchange-rates': currency,
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/lib/lists/list-scroll-snapshot': { LIST_SCROLL_SNAPSHOT_TTL: 30 * 60_000 },
    '~/lib/markets/detail-navigation': {
      createMarketDetailNavigationState: () => ({}),
      getMarketListRestoreEntryKey: () => undefined,
    },
    '~/lib/markets/market-request': {},
    '~/lib/markets/presentation': presentation,
    '~/lib/markets/use-market-price-animation': {
      useMarketPriceAnimation: () => undefined,
    },
    '~/lib/markets/use-market-tickers': {
      useMarketTickerStream: () => {},
      useMarketTicker: (market: string | undefined, initial?: WarehouseTicker) =>
        (market && live[market]) || normalizeMarketTicker(initial),
    },
    '~/lib/utils': {},
    './market-controls': {
      MarketAssetLogo: () => null,
      MarketWatchButton: () => null,
      MarketError: () => null,
    },
  };
  const { MarketAssetList } = loadModule<typeof import('./market-asset-list')>(
    new URL('./market-asset-list.tsx', import.meta.url),
    mocks,
  );
  const { MarketTickerPanel } = loadModule<typeof import('./market-ticker-panel')>(
    new URL('./market-ticker-panel.tsx', import.meta.url),
    mocks,
  );
  const data: MarketsAssetsData = {
    currency: 'KRW',
    scope: { viewerId: null, language: 'en' },
    query: {
      exchange: ticker.exchange,
      quote: ticker.quote,
      keyword: '',
      orderBy: 'volume',
      view: 'all',
      symbols: [],
      cursor: null,
    },
    assets: { items: [asset], cursor: null },
    tickers: [ticker],
    storiesBySymbol: {},
    errors: { assets: false, tickers: false, stories: false },
  };
  return {
    list: (layout: 'list' | 'grid') =>
      renderToStaticMarkup(
        <MarketAssetList
          data={data}
          bookmarks={[]}
          toggle={() => true}
          paginationEnabled
          layout={layout}
        />,
      ),
    detail: () =>
      renderToStaticMarkup(
        <MarketTickerPanel
          asset={asset}
          language="en"
          venue={data.query}
          tickers={[ticker]}
          bookmarked={false}
          toggle={() => true}
          onSelectVenue={() => {}}
        />,
      ),
    publish: (update: Partial<WarehouseTicker>) => {
      const normalized = normalizeMarketTicker({ ...ticker, ...update });
      assert.ok(normalized);
      live = mergeMarketTickers(live, [normalized]);
    },
  };
}

function changeElement(html: string, source = 'exchangeChange') {
  const paragraph = html.match(
    new RegExp(`<p(?=[^>]*title="markets\\.${source}")[^>]*>[\\s\\S]*?<\\/p>`),
  );
  assert.ok(paragraph, `Missing ${source} change paragraph`);
  return paragraph[0];
}

for (const layout of ['list', 'grid'] as const) {
  it(`uses the selected venue's +0.21% in ${layout} and detail when the aggregate is -5.02%`, () => {
    const f = fixture();
    for (const html of [f.list(layout), f.detail()]) {
      const change = changeElement(html);
      assert.match(change, /\+0\.21%/);
      assert.match(change, /text-positive/);
      assert.match(change, /data-direction="up"/);
      assert.doesNotMatch(html, /-5\.02%|aggregateChange24h/);
      assert.match(html, /100 KRW/);
    }
  });

  it(`preserves a real zero and keeps unavailable venue changes separate from the aggregate in ${layout}`, () => {
    const zero = fixture({ ...initialTicker, lastPriceChangePercent: 0 });
    for (const html of [zero.list(layout), zero.detail()]) {
      const change = changeElement(html);
      assert.match(change, /0\.00%/);
      assert.doesNotMatch(change, /data-direction|text-positive|text-negative/);
    }
    for (const value of [null, undefined, NaN, Infinity, -Infinity]) {
      const f = fixture({
        ...initialTicker,
        lastPriceChangePercent: value,
      } as unknown as WarehouseTicker);
      for (const html of [f.list(layout), f.detail()]) {
        const change = changeElement(html);
        assert.match(change, /—/);
        assert.doesNotMatch(
          change,
          /0\.00%|-5\.02%|data-direction|text-positive|text-negative/,
        );
      }
    }
  });

  it(`uses aggregate price, change and source together only without an available venue ticker in ${layout}`, () => {
    const f = fixture({ ...initialTicker, lastPrice: 0 });
    const html = f.list(layout);
    const change = changeElement(html, 'aggregateChange24h');
    assert.match(change, /-5\.02%/);
    assert.match(change, /text-negative/);
    assert.match(change, /data-direction="down"/);
    assert.doesNotMatch(html, /exchangeChange|\+0\.21%/);
    assert.match(html, /100 KRW/);
  });

  it(`rerenders ${layout} and detail together for percentage-only live changes and missing live values`, () => {
    const f = fixture();
    f.publish({ lastPriceChangePercent: -0.75, updatedAt: '2026-11-06T00:00:01Z' });
    for (const html of [f.list(layout), f.detail()]) {
      assert.match(changeElement(html), /-0\.75%/);
      assert.match(changeElement(html), /text-negative/);
      assert.match(html, /100 KRW/);
    }
    f.publish({
      lastPriceChangePercent: null as unknown as number,
      updatedAt: '2026-11-06T00:00:02Z',
    });
    for (const html of [f.list(layout), f.detail()]) {
      assert.match(changeElement(html), /—/);
      assert.doesNotMatch(changeElement(html), /\+0\.21%|-0\.75%|-5\.02%/);
    }
  });
}
