import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createMarketDetailNavigationState,
  getAvailableMarketTickers,
  getMarketDetailBackLink,
  getMarketDetailBackPath,
  getMarketListPath,
  getMarketListRestoreEntryKey,
} from './detail-navigation';
import type { MarketDetailData } from './types';

function ticker(exchange: string, quote: string, base = 'BTC', type = 'spot') {
  return { exchange, quote, base, type } as MarketDetailData['tickers'][number];
}

function detail(tickers: MarketDetailData['tickers'], exchange = 'upbit', quote = 'KRW') {
  return {
    asset: { symbol: 'BTC' } as MarketDetailData['asset'],
    tickers,
    query: { exchange, quote } as MarketDetailData['query'],
  };
}

test('the header returns to the selected market pair and omits detail-only state', () => {
  const data = detail(
    [ticker('coinbase', 'USD'), ticker('binance', 'USDT')],
    'binance',
    'USDT',
  );
  data.query = {
    ...data.query,
    tab: 'posts',
    from: 1,
    to: 2,
    postsCursor: 'next',
    newsCursor: 'news',
  };
  assert.equal(getMarketDetailBackPath(data), '/markets?exchange=binance&quote=USDT');
  assert.equal(
    getMarketDetailBackPath(data),
    getMarketListPath({ exchange: 'binance', quote: 'USDT' }),
  );
});

test('an unavailable requested venue uses the same first supported spot ticker as the page', () => {
  const tickers = [
    ticker('binance', 'USDT'),
    ticker('upbit', 'KRW', 'ETH'),
    ticker('upbit', 'KRW', 'BTC', 'futures'),
    ticker('upbit', 'USD'),
    ticker('unsupported', 'USD'),
    ticker('coinbase', 'USD'),
  ];
  assert.deepEqual(getAvailableMarketTickers(tickers, 'BTC'), [tickers[5], tickers[0]]);
  assert.equal(
    getMarketDetailBackPath(detail(tickers)),
    '/markets?exchange=coinbase&quote=USD',
  );
});

test('missing ticker data retains the validated query venue, and failed detail loads have a list fallback', () => {
  assert.equal(
    getMarketDetailBackPath(detail([], 'bitbank', 'JPY')),
    '/markets?exchange=bitbank&quote=JPY',
  );
  assert.equal(getMarketDetailBackPath(), '/markets');
});

test('list origins retain every filter and the history entry through an explicit return', () => {
  const search =
    '?keyword=Bitcoin%20cash&orderBy=gainers&view=watchlist&symbols=BTC%2CETH&exchange=binance&quote=USDT&cursor=next';
  for (const pathname of ['/markets', '/en/markets', '/ko/markets', '/ja/markets']) {
    const state = createMarketDetailNavigationState({
      key: 'filtered-list-entry',
      pathname,
      search,
    });
    assert.deepEqual(state, {
      marketListOrigin: { entryKey: 'filtered-list-entry', href: `/markets${search}` },
    });
    const back = getMarketDetailBackLink(state, detail([ticker('coinbase', 'USD')]));
    assert.deepEqual(back, {
      to: `/markets${search}`,
      state: { marketListRestoreEntryKey: 'filtered-list-entry' },
    });
    assert.equal(getMarketListRestoreEntryKey(back.state), 'filtered-list-entry');
  }
});

test('direct detail visits and malformed origins use the displayed venue without restoration', () => {
  const data = detail([ticker('coinbase', 'USD')]);
  for (const state of [
    null,
    undefined,
    'invalid',
    {},
    { marketListOrigin: null },
    { marketListOrigin: { entryKey: '', href: '/markets' } },
    { marketListOrigin: { entryKey: 12, href: '/markets' } },
    { marketListOrigin: { entryKey: 'list' } },
    ...[
      'https://example.org/markets',
      '//example.org/markets',
      '/markets/BTC',
      '/markets#asset',
      '/markets?view=watchlist#asset',
    ].map((href) => ({ marketListOrigin: { entryKey: 'list', href } })),
  ]) {
    assert.deepEqual(getMarketDetailBackLink(state, data), {
      to: '/markets?exchange=coinbase&quote=USD',
      state: undefined,
    });
  }
  assert.deepEqual(getMarketDetailBackLink(undefined), {
    to: '/markets',
    state: undefined,
  });
  for (const state of [
    null,
    undefined,
    'invalid',
    {},
    { marketListRestoreEntryKey: '' },
    { marketListRestoreEntryKey: 12 },
  ]) {
    assert.equal(getMarketListRestoreEntryKey(state), undefined);
  }
});
