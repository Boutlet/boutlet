import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getMarketExchangePriority, orderMarketVenues } from './venue-priority';

const priorities = {
  KRW: ['upbit', 'coinbase', 'binance', 'bithumb', 'kraken', 'okx', 'bitbank'],
  JPY: ['bitbank', 'coinbase', 'upbit', 'binance', 'kraken', 'okx', 'bithumb'],
  USD: ['coinbase', 'binance', 'upbit', 'kraken', 'okx', 'bitbank', 'bithumb'],
};

test('fiat priorities match the widget across every supported exchange', () => {
  for (const [currency, expected] of Object.entries(priorities)) {
    assert.deepEqual(getMarketExchangePriority(currency), expected);
    assert.deepEqual(getMarketExchangePriority(currency.toLowerCase()), expected);
  }
  assert.deepEqual(getMarketExchangePriority('EUR'), priorities.USD);
  assert.deepEqual(getMarketExchangePriority('ja'), priorities.USD);
});

test('venue ordering retains all rows, puts unknown exchanges last, and does not mutate input', () => {
  const input = Object.freeze([
    Object.freeze({ exchange: 'unlisted-a', quote: 'USD', id: 1 }),
    Object.freeze({ exchange: 'bithumb', quote: 'KRW', id: 2 }),
    Object.freeze({ exchange: 'coinbase', quote: 'USDC', id: 3 }),
    Object.freeze({ exchange: 'bitbank', quote: 'JPY', id: 4 }),
    Object.freeze({ exchange: 'upbit', quote: 'KRW', id: 5 }),
    Object.freeze({ exchange: 'coinbase', quote: 'USD', id: 6 }),
    Object.freeze({ exchange: 'unlisted-b', quote: 'EUR', id: 7 }),
    Object.freeze({ exchange: 'okx', quote: 'USDT', id: 8 }),
    Object.freeze({ exchange: 'kraken', quote: 'USD', id: 9 }),
    Object.freeze({ exchange: 'binance', quote: 'USDT', id: 10 }),
  ]);
  const original = [...input];
  for (const [currency, priority] of Object.entries(priorities)) {
    const result = orderMarketVenues(input, currency);
    const expected = [
      ...priority.flatMap((exchange) => input.filter((row) => row.exchange === exchange)),
      input[0],
      input[6],
    ];
    assert.deepEqual(result, expected);
    assert.notEqual(result, input);
    assert.equal(result.length, input.length);
    assert.ok(
      result.every((row) => input.includes(row)),
      'Row objects retain identity',
    );
    assert.deepEqual(input, original);
  }
  assert.deepEqual(orderMarketVenues([], 'KRW'), []);
});
