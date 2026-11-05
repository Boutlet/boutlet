import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getMarketCandleUnit,
  getMarketDetailQuery,
  getMarketListQuery,
  getMarketRange,
  marketStoriesSearch,
  normalizeMarketSymbol,
} from './queries';

describe('market URL query boundary', () => {
  it('uses an available reference venue for each language, rejecting unsupported pairs', () => {
    assert.deepEqual(getMarketListQuery(new URLSearchParams(), 'en-US'), {
      exchange: 'coinbase',
      quote: 'USD',
      keyword: '',
      orderBy: 'volume',
      view: 'all',
      symbols: [],
      cursor: null,
    });
    assert.deepEqual(getMarketListQuery(new URLSearchParams(), 'ja-JP'), {
      exchange: 'bitbank',
      quote: 'JPY',
      keyword: '',
      orderBy: 'volume',
      view: 'all',
      symbols: [],
      cursor: null,
    });
    const query = getMarketListQuery(
      new URLSearchParams('exchange=upbit&quote=USD&orderBy=untrusted'),
      'en',
    );
    assert.equal(query.exchange, 'upbit');
    assert.equal(query.quote, 'KRW');
    assert.equal(query.orderBy, 'volume');
  });

  it('normalizes and deduplicates bookmark symbols while retaining search and pagination', () => {
    const params = new URLSearchParams(
      'q= bitcoin &view=watchlist&symbols=btc,ETH&symbols=btc&symbols=bad/symbol&orderBy=gainers&cursor=page-2',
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
