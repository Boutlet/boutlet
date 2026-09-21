import assert from 'node:assert/strict';
import test from 'node:test';

import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import {
  formatMarketChange,
  formatMarketPrice,
  marketAssetName,
  marketExchangeName,
  marketPath,
  safeExternalMarketUrl,
} from './presentation';

test('prices keep the venue quote currency and enough precision for small tokens', () => {
  assert.equal(formatMarketPrice(111140170, 'KRW', 'ko'), '111,140,170 KRW');
  assert.equal(formatMarketPrice(81596.41, 'USDT', 'en'), '81,596.41 USDT');
  assert.equal(formatMarketPrice(0.00000281, 'USDT', 'en'), '0.00000281 USDT');
  assert.equal(formatMarketPrice(0.127, 'BTC', 'en'), '0.127 BTC');
});

test('missing or invalid prices and changes do not pretend to be zero market data', () => {
  for (const value of [null, undefined, NaN, Infinity, -1, 0]) {
    assert.equal(formatMarketPrice(value, 'USD', 'en'), '—');
  }
  for (const value of [null, undefined, NaN, Infinity]) {
    assert.equal(formatMarketChange(value, 'en'), '—');
  }
  assert.equal(formatMarketChange(0, 'en'), '0.00%');
  assert.equal(formatMarketChange(1.875, 'en'), '+1.88%');
  assert.equal(formatMarketChange(-1.2, 'ko'), '-1.20%');
});

test('Korean asset names use localized metadata and safely fall back to canonical names', () => {
  const asset = {
    symbol: 'BTC',
    name: 'Bitcoin',
    nameI18n: { ko: '비트코인' },
  } as CryptoAsset;
  assert.equal(marketAssetName(asset, 'ko-KR'), '비트코인');
  assert.equal(marketAssetName(asset, 'en-US'), 'Bitcoin');
  assert.equal(
    marketAssetName({ ...asset, nameI18n: { ko: '', ja: '' } }, 'ko'),
    'Bitcoin',
  );
  assert.equal(
    marketAssetName({ ...asset, name: '', nameI18n: { ko: '', ja: '' } }, 'ko'),
    'BTC',
  );
  assert.equal(marketExchangeName('upbit', 'ko'), '업비트');
  assert.equal(marketExchangeName('upbit', 'en'), 'Upbit');
  assert.equal(marketExchangeName('unknown', 'en'), 'unknown');
});

test('detail links preserve the chosen venue and encode URL-sensitive input', () => {
  const url = new URL(marketPath('A/B', 'upbit', 'KRW'), 'https://boutlet.io');
  assert.equal(url.pathname, '/markets/A%2FB');
  assert.equal(url.searchParams.get('exchange'), 'upbit');
  assert.equal(url.searchParams.get('quote'), 'KRW');
});

test('asset links only permit navigable HTTP(S) URLs, not script or data payloads', () => {
  assert.equal(
    safeExternalMarketUrl('https://example.org/whitepaper.pdf'),
    'https://example.org/whitepaper.pdf',
  );
  assert.equal(safeExternalMarketUrl('http://example.org'), 'http://example.org/');
  for (const value of [
    null,
    undefined,
    '',
    '/relative',
    'not a URL',
    'javascript:alert(1)',
    'data:text/html,hello',
    'file:///private/document',
  ]) {
    assert.equal(safeExternalMarketUrl(value), null);
  }
});
