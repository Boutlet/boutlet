import assert from 'node:assert/strict';
import test from 'node:test';

import { convertCurrencyAmount, type ExchangeRates } from './exchange-rates';

const snapshot = (values: Record<string, number>): ExchangeRates =>
  Object.fromEntries(
    Object.entries(values).map(([pair, rate]) => [
      pair,
      { rate, exchange: 'test', updatedAt: '2026-09-21T00:00:00Z' },
    ]),
  );

test('same currency preserves the native quote without depending on Redis', () => {
  assert.equal(convertCurrencyAmount(111092000, 'KRW', 'KRW', {}), 111092000);
  assert.equal(convertCurrencyAmount(0, 'USD', 'USD', {}), 0);
  assert.equal(convertCurrencyAmount(10, ' usd ', 'usd', {}), 10);
});

test('direct and inverse fiat rates convert native prices in the correct direction', () => {
  const rates = snapshot({ 'USD-KRW': 1400, 'JPY-USD': 0.007 });
  assert.equal(convertCurrencyAmount(100, 'USD', 'KRW', rates), 140000);
  assert.equal(convertCurrencyAmount(140000, 'KRW', 'USD', rates), 100);
  assert.ok(Math.abs(convertCurrencyAmount(100, 'JPY', 'KRW', rates)! - 980) < 0.00001);
});

test('USD and KRW amounts convert to JPY through a direct quote or a USD cross-rate', () => {
  const rates = snapshot({ 'USD-JPY': 150, 'USD-KRW': 1400 });
  assert.equal(convertCurrencyAmount(100, 'USD', 'JPY', rates), 15000);
  assert.equal(convertCurrencyAmount(140000, 'KRW', 'JPY', rates), 15000);
});

test('USDT uses the actual pair and falls back to a USD cross-rate, never a fabricated peg', () => {
  const rates = snapshot({ 'USDT-KRW': 1410, 'USDT-USD': 0.998, 'USD-KRW': 1400 });
  assert.equal(convertCurrencyAmount(100, 'USDT', 'KRW', rates), 141000);
  assert.equal(convertCurrencyAmount(100, 'USDT', 'USD', rates), 99.8);
  delete rates['USDT-KRW'];
  assert.equal(convertCurrencyAmount(100, 'USDT', 'KRW', rates), 139720);
  assert.equal(convertCurrencyAmount(100, 'USDT', 'USD', {}), null);
});

test('missing or invalid source values/rates cannot produce plausible but false prices', () => {
  for (const amount of [undefined, null, NaN, Infinity, -1]) {
    assert.equal(
      convertCurrencyAmount(amount, 'USD', 'KRW', snapshot({ 'USD-KRW': 1400 })),
      null,
    );
  }
  for (const rate of [0, -1, NaN, Infinity]) {
    assert.equal(
      convertCurrencyAmount(100, 'USD', 'KRW', snapshot({ 'USD-KRW': rate })),
      null,
    );
  }
  assert.equal(
    convertCurrencyAmount(100, 'EUR', 'KRW', snapshot({ 'USD-KRW': 1400 })),
    null,
  );
  assert.equal(
    convertCurrencyAmount(Number.MAX_VALUE, 'USD', 'KRW', snapshot({ 'USD-KRW': 1400 })),
    null,
  );
  assert.equal(convertCurrencyAmount(1, '', '', {}), null);
});
