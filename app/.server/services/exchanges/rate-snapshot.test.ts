import assert from 'node:assert/strict';
import test from 'node:test';

import { EXCHANGE_RATE_KEYS, parseExchangeRateSnapshot } from './rate-snapshot';

test('Redis keys retain the existing exchange-rate contract and valid metadata', () => {
  const index = EXCHANGE_RATE_KEYS.indexOf('exchangeRate:fx-idc:USD-KRW');
  assert.ok(index >= 0);
  assert.equal(EXCHANGE_RATE_KEYS.length, 25);
  const values: (string | null)[] = EXCHANGE_RATE_KEYS.map(() => null);
  values[index] = JSON.stringify({ rate: 1400, updatedAt: '2026-09-21T00:00:00Z' });
  assert.deepEqual(parseExchangeRateSnapshot(values), {
    'USD-KRW': { rate: 1400, updatedAt: '2026-09-21T00:00:00Z', exchange: 'fx-idc' },
  });
});

test('corrupt, missing, negative, or undated rates are omitted without default values', () => {
  const values = [
    'broken',
    'null',
    '{}',
    '[]',
    JSON.stringify({ rate: '1400', updatedAt: '2026-09-21' }),
    JSON.stringify({ rate: -1, updatedAt: '2026-09-21' }),
    JSON.stringify({ rate: 1400, updatedAt: 'invalid' }),
  ];
  assert.deepEqual(parseExchangeRateSnapshot(values), {});
});
