import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getMarketCandleUnit,
  getMarketDetailQuery,
  getMarketListQuery,
  getMarketRange,
  getMarketVenue,
  getMarketVenues,
  marketStoriesSearch,
  normalizeMarketSymbol,
} from './queries';

describe('market URL query boundary', () => {
  it('defaults list and detail reference venues to the selected fiat currency', () => {
    const defaults = [
      ['KRW', 'upbit', 'KRW'],
      ['JPY', 'bitbank', 'JPY'],
      ['USD', 'coinbase', 'USD'],
      ['jpy', 'bitbank', 'JPY'],
      ['ja-JP', 'coinbase', 'USD'],
      ['unknown', 'coinbase', 'USD'],
    ];
    for (const [currency, exchange, quote] of defaults) {
      const params = new URLSearchParams();
      const expected = { exchange, quote };
      assert.deepEqual(getMarketVenue(params, currency), expected);
      const list = getMarketListQuery(params, currency);
      const detail = getMarketDetailQuery(params, currency);
      assert.deepEqual({ exchange: list.exchange, quote: list.quote }, expected);
      assert.deepEqual({ exchange: detail.exchange, quote: detail.quote }, expected);
    }
    assert.deepEqual(getMarketListQuery(new URLSearchParams()), {
      exchange: 'coinbase',
      quote: 'USD',
      keyword: '',
      orderBy: 'volume',
      view: 'all',
      symbols: [],
      cursor: null,
    });
  });

  it('retains explicit venue choices across currencies and corrects unsupported quote pairs', () => {
    for (const currency of ['KRW', 'JPY', 'USD']) {
      const explicit = new URLSearchParams('exchange=binance&quote=usdt');
      assert.deepEqual(getMarketVenue(explicit, currency), {
        exchange: 'binance',
        quote: 'USDT',
      });
      assert.deepEqual(
        getMarketVenue(new URLSearchParams('exchange=upbit&quote=USD'), currency),
        { exchange: 'upbit', quote: 'KRW' },
      );
    }
    const query = getMarketListQuery(
      new URLSearchParams('exchange=upbit&quote=USD&orderBy=untrusted'),
      'USD',
    );
    assert.equal(query.exchange, 'upbit');
    assert.equal(query.quote, 'KRW');
    assert.equal(query.orderBy, 'volume');
    assert.deepEqual(
      getMarketVenue(new URLSearchParams('exchange=unsupported&quote=USD'), 'JPY'),
      { exchange: 'bitbank', quote: 'JPY' },
    );
  });

  it('orders supported venue options by fiat while retaining each native quote', () => {
    const expected = {
      KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
      JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
      USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
    };
    const nativeQuotes = {
      upbit: 'KRW',
      bithumb: 'KRW',
      coinbase: 'USD',
      binance: 'USDT',
      kraken: 'USD',
      okx: 'USDT',
      bitbank: 'JPY',
    };
    for (const [currency, exchanges] of Object.entries(expected)) {
      assert.deepEqual(
        getMarketVenues(currency),
        exchanges.map((exchange) => ({
          exchange,
          quote: nativeQuotes[exchange as keyof typeof nativeQuotes],
        })),
      );
    }
  });

  it('normalizes and deduplicates bookmark symbols while retaining search and pagination', () => {
    const params = new URLSearchParams(
      'exchange=binance&quote=USDT&q= bitcoin &view=watchlist&symbols=btc,ETH&symbols=btc&symbols=bad/symbol&orderBy=gainers&cursor=page-2',
    );
    const query = getMarketListQuery(params);
    assert.deepEqual(query.symbols, ['BTC', 'ETH']);
    assert.equal(query.keyword, 'bitcoin');
    assert.equal(query.view, 'watchlist');
    assert.equal(query.orderBy, 'gainers');
    assert.equal(query.cursor, 'page-2');
    assert.equal(normalizeMarketSymbol('1000pepe'), '1000PEPE');
    assert.equal(normalizeMarketSymbol('../btc'), null);
    assert.equal(normalizeMarketSymbol('A'.repeat(33)), null);
  });

  it('discards cursors without a fixed venue when the default changes with fiat', () => {
    for (const currency of ['KRW', 'JPY', 'USD']) {
      const unbound = getMarketListQuery(
        new URLSearchParams('cursor=old-page'),
        currency,
      );
      assert.equal(unbound.cursor, null);
      const bound = getMarketListQuery(
        new URLSearchParams('exchange=binance&quote=USDT&cursor=old-page'),
        currency,
      );
      assert.equal(bound.exchange, 'binance');
      assert.equal(bound.cursor, 'old-page');
    }
  });

  it('does not turn an empty watchlist into an unrestricted symbols list', () => {
    const query = getMarketListQuery(new URLSearchParams('view=watchlist'));
    assert.equal(query.view, 'watchlist');
    assert.deepEqual(query.symbols, []);
  });

  it('requires both ends of a valid half-open candle interval', () => {
    const from = Date.parse('2026-09-20T00:00:00Z');
    const to = from + 3_600_000;
    assert.deepEqual(
      getMarketRange(new URLSearchParams({ from: String(from), to: String(to) })),
      { from, to },
    );
    for (const params of [
      `from=${from}`,
      `to=${to}`,
      `from=${to}&to=${from}`,
      `from=${from}&to=${from}`,
      `from=NaN&to=${to}`,
      'from=1&to=8640000000000001',
      `from=${from}&to=${to + 367 * 86_400_000}`,
    ])
      assert.deepEqual(getMarketRange(new URLSearchParams(params)), {
        from: null,
        to: null,
      });
  });

  it('round-trips selected candle, venue, tab and independent story cursors', () => {
    const query = getMarketDetailQuery(
      new URLSearchParams(
        'exchange=binance&quote=USDT&tab=all&from=1750000000000&to=1750003600000&postsCursor=p2&newsCursor=n2&mixedCursor=m2',
      ),
    );
    assert.deepEqual(getMarketDetailQuery(marketStoriesSearch(query)), query);
    assert.equal(query.tab, 'all');
    assert.equal(query.mixedCursor, 'm2');
    assert.equal(
      getMarketDetailQuery(new URLSearchParams({ mixedCursor: 'x'.repeat(4097) }))
        .mixedCursor,
      null,
    );
    assert.equal(getMarketDetailQuery(new URLSearchParams()).tab, 'all');
    assert.equal(getMarketDetailQuery(new URLSearchParams('tab=posts')).tab, 'posts');
    assert.equal(getMarketDetailQuery(new URLSearchParams('tab=news')).tab, 'news');
    assert.equal(getMarketDetailQuery(new URLSearchParams('tab=untrusted')).tab, 'all');
  });

  it('uses 30-minute candles by default and only accepts exposed intervals', () => {
    assert.equal(getMarketCandleUnit(new URLSearchParams()), '30m');
    assert.equal(getMarketCandleUnit(new URLSearchParams('unit=1h')), '1h');
    assert.equal(getMarketCandleUnit(new URLSearchParams('unit=10m')), '10m');
    assert.equal(getMarketCandleUnit(new URLSearchParams('unit=1w')), '30m');
    assert.equal(getMarketCandleUnit(new URLSearchParams('unit=untrusted')), '30m');
  });

  it('preserves selected asset identity with venue, filters and resource cursors', () => {
    const query = getMarketDetailQuery(
      new URLSearchParams('assetSlug=bitcoin&exchange=coinbase&quote=USD&postsCursor=p2'),
    );
    assert.equal(query.assetSlug, 'bitcoin');
    assert.deepEqual(getMarketDetailQuery(marketStoriesSearch(query)), query);
    assert.equal(
      getMarketDetailQuery(new URLSearchParams('assetSlug=../bitcoin')).assetSlug,
      undefined,
    );
  });
});
