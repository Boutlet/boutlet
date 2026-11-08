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

function detail(
  tickers: MarketDetailData['tickers'],
  exchange = 'upbit',
  quote = 'KRW',
  currency = 'USD',
) {
  return {
    currency,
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

test('unavailable reference markets fall back in fiat order in detail and return links', () => {
  const tickers = [
    ticker('bithumb', 'KRW'),
    ticker('okx', 'USDT'),
    ticker('binance', 'USDT'),
    ticker('upbit', 'KRW'),
    ticker('bitbank', 'JPY'),
    ticker('kraken', 'USD'),
    ticker('coinbase', 'USD'),
  ];
  const expected = {
    KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
    JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
    USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
  };
  const original = [...tickers];
  for (const [currency, priority] of Object.entries(expected)) {
    assert.deepEqual(
      getAvailableMarketTickers(tickers, 'BTC', currency).map((row) => row.exchange),
      priority,
    );
    // Every missing preferred venue advances to the next available supported market.
    for (let start = 1; start < priority.length; start++) {
      const available = tickers.filter((row) =>
        priority.slice(start).includes(row.exchange),
      );
      const first = available.find((row) => row.exchange === priority[start])!;
      const requested = tickers.find((row) => row.exchange === priority[0])!;
      const data = detail(available, requested.exchange, requested.quote, currency);
      const path = getMarketListPath(first);
      assert.equal(getMarketDetailBackPath(data), path);
      assert.deepEqual(getMarketDetailBackLink(undefined, data), {
        to: path,
        state: undefined,
      });
    }
    const explicit = detail(tickers, 'binance', 'USDT', currency);
    assert.equal(
      getMarketDetailBackPath(explicit),
      '/markets?exchange=binance&quote=USDT',
    );
  }
  assert.deepEqual(tickers, original);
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
