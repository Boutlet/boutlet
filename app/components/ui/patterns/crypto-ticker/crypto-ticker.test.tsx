import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { Currency } from '~/common/config';
import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import {
  buildClampPlan,
  getMeasurementBlocks,
} from '~/components/domain/post/renderer/utils/post-document-clamp';
import type { ExchangeRates } from '~/lib/currency/exchange-rates';
import { UiLocaleProvider } from '~/lib/i18n';

import { CryptoTicker } from './crypto-ticker';
import { tickerAssetKey } from './ticker-model';

function render({
  cached = false,
  measurement = false,
  language = 'ko',
  currency = Currency.USD,
  mode = 'feed',
  rates = {
    'USD-KRW': { rate: 1400, updatedAt: '2026-11-03T00:00:00Z', exchange: 'fixture' },
    'USD-JPY': { rate: 150, updatedAt: '2026-11-03T00:00:00Z', exchange: 'fixture' },
  },
}: {
  cached?: boolean;
  measurement?: boolean;
  language?: 'ko' | 'en' | 'ja';
  currency?: Currency;
  mode?: 'editor' | 'feed' | 'detail';
  rates?: ExchangeRates;
} = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  if (cached)
    client.setQueryData(tickerAssetKey('bitcoin', 'BTC'), {
      slug: 'bitcoin',
      symbol: 'BTC',
      name: 'Bitcoin',
      nameI18n: { ko: '비트코인', ja: 'ビットコイン' },
      stats: {
        price: 70000,
        quoteAsset: 'USD',
        priceChangePct24h: 1.25,
        volumeQuote24h: 150000000,
        aggregatedAt: new Date().toISOString(),
      },
      miniChart24h: [1, 2, 3].map((price, index) => ({
        price,
        pointAt: new Date(Date.now() - (3 - index) * 3_600_000).toISOString(),
      })),
    });
  const router = createMemoryRouter(
    [
      {
        id: 'root',
        path: '/',
        element: (
          <CryptoTicker
            assetSlug="bitcoin"
            symbol="BTC"
            mode={mode}
            measurement={measurement}
          />
        ),
      },
    ],
    { hydrationData: { loaderData: { root: { currency, exchangeRates: rates } } } },
  );
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <UiLocaleProvider language={language}>
        <RouterProvider router={router} />
      </UiLocaleProvider>
    </QueryClientProvider>,
  );
  assert.equal(client.isFetching(), 0, 'SSR and hidden measurements do not fetch quotes');
  router.dispose();
  client.clear();
  return html;
}
test('SSR reserves fixed geometry with a slug-specific market link and no iframe/network', () => {
  const html = render();
  assert.match(html, /h-\[148px\]/);
  assert.match(html, /href="\/markets\/BTC\?assetSlug=bitcoin"/);
  assert.doesNotMatch(html, /data-no-post-open/);
  assert.match(render({ mode: 'editor' }), /data-no-post-open="true"/);
  assert.match(render({ mode: 'detail' }), /data-no-post-open="true"/);
  assert.doesNotMatch(html, /<iframe|<script|<polyline/);
});
test('cached quotes render localized names, chart and turnover in the selected currency', () => {
  const ko = render({ cached: true });
  assert.match(ko, /비트코인/);
  assert.match(ko, /\$70,000/);
  assert.match(ko, /USD · 24시간 · 1.5억 USD/);
  assert.doesNotMatch(ko, /이전 시세|종합 시세 ·|시간별|게시 시점이 아닌/);
  assert.match(ko, /aria-label="현재 시세"/);
  assert.match(ko, /\+1\.25%/);
  assert.match(ko, /<polyline/);
  assert.match(render({ cached: true, language: 'ja' }), /ビットコイン/);
});
test('editor, feed and detail convert cached USD prices and turnover using shared FX rates', () => {
  for (const mode of ['editor', 'feed', 'detail'] as const) {
    const krw = render({ cached: true, currency: Currency.KRW, mode });
    assert.match(krw, /98,000,000원/);
    assert.match(krw, /KRW · 24시간 · 2100억 KRW/);
    assert.match(krw, /\+1\.25%/);
    const jpy = render({ cached: true, currency: Currency.JPY, language: 'ja', mode });
    assert.match(jpy, /¥10,500,000/);
    assert.match(jpy, /JPY · 24時間 · 225億 JPY/);
  }
});
test('missing exchange rates do not mislabel an unconverted USD value as KRW', () => {
  const html = render({ cached: true, currency: Currency.KRW, rates: {} });
  assert.match(html, /KRW · 24시간 · —/);
  assert.doesNotMatch(html, /70,000|1.5억|NaN|undefined/);
});
test('hidden measurement has no interactive controls or market navigation', () => {
  const html = render({ measurement: true });
  assert.doesNotMatch(html, /<button|<a |<iframe/);
});
test('feed clamp keeps a ticker after fitting text, but never mounts it in hidden measurement', () => {
  const blocks: PostBlock[] = [
    { id: 'p', type: 'paragraph', content: [{ type: 'text', text: 'Opinion' }] },
    { id: 'ticker', type: 'cryptoTicker', assetSlug: 'bitcoin', symbol: 'BTC' },
  ];
  const result = buildClampPlan({
    blocks,
    measuredBlockMeta: new Map([['p', { textLines: 5 }]]),
  });
  assert.equal(result.plan[1].mode, 'full');
  assert.deepEqual(
    getMeasurementBlocks(blocks, 8).map((b) => b.id),
    ['p'],
  );
});
