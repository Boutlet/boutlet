import assert from 'node:assert/strict';
import test from 'node:test';

import { parseMarketWatchlist } from './use-market-watchlist';

test('absent or corrupted browser storage starts with an empty watchlist', () => {
  for (const value of [null, '', 'not JSON', '{}', 'null', '42', '"BTC"']) {
    assert.deepEqual(parseMarketWatchlist(value), []);
  }
});

test('watchlist symbols are normalized and deduplicated without admitting invalid values', () => {
  assert.deepEqual(
    parseMarketWatchlist(
      JSON.stringify([
        'btc',
        ' BTC ',
        'eth',
        123,
        null,
        {},
        'BTC/USDT',
        '../BTC',
        '비트코인',
        '1000pepe',
        'x'.repeat(33),
      ]),
    ),
    ['BTC', 'ETH', '1000PEPE'],
  );
});

test('the persisted watchlist has at most 20 unique symbols and duplicates do not consume capacity', () => {
  const symbols = Array.from({ length: 25 }, (_, index) => `COIN${index}`);
  const values = [...Array(100).fill('coin0'), ...symbols];
  assert.deepEqual(parseMarketWatchlist(JSON.stringify(values)), symbols.slice(0, 20));
});
