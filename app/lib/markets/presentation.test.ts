import assert from 'node:assert/strict';
import test from 'node:test';

import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import {
  formatConvertedMarketPrice,
  formatMarketActivity,
  formatMarketChange,
  formatMarketPrice,
  formatMarketPriceGap,
  marketAssetName,
  marketExchangeName,
  marketPath,
  marketPriceGap,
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

test('side tickers report how far their converted price sits from the selected venue', () => {
  assert.equal(marketPriceGap(101, 100), 1);
  assert.equal(marketPriceGap(99, 100), -1);
  assert.equal(marketPriceGap(100, 100), 0);
  for (const value of [null, undefined, NaN, Infinity, 0, -1]) {
    assert.equal(marketPriceGap(value, 100), null);
    assert.equal(marketPriceGap(100, value), null);
  }
  assert.equal(formatMarketPriceGap(0.104, 'en'), '(+0.10%)');
  assert.equal(formatMarketPriceGap(-0.07, 'ko'), '(-0.07%)');
  assert.equal(formatMarketPriceGap(0, 'en'), '(0.00%)');
  assert.equal(formatMarketPriceGap(null, 'en'), null);
});

test('localized asset and exchange names safely fall back to canonical names', () => {
  const asset = {
    symbol: 'BTC',
    name: 'Bitcoin',
    nameI18n: { ja: 'ビットコイン', ko: '비트코인' },
  } as CryptoAsset;
  assert.equal(marketAssetName(asset, 'ko-KR'), '비트코인');
  assert.equal(marketAssetName(asset, 'ja-JP'), 'ビットコイン');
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
  assert.equal(marketExchangeName('upbit', 'ja'), 'アップビット');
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

test('converted prices use the selected fiat unit and retain tiny token precision', () => {
  assert.equal(formatConvertedMarketPrice(111140170.4, 'KRW', 'ko'), '111,140,170원');
  assert.equal(formatConvertedMarketPrice(0.03815, 'KRW', 'ko'), '0.03815원');
  assert.equal(formatConvertedMarketPrice(111140170.4, 'KRW', 'en'), '₩111,140,170');
  assert.equal(formatConvertedMarketPrice(111140170.4, 'KRW', 'ja'), '₩111,140,170');
  assert.equal(formatConvertedMarketPrice(12345.6, 'JPY', 'ja'), '¥12,346');
  assert.equal(formatConvertedMarketPrice(12345.6, 'JPY', 'ko'), '¥12,346');
  assert.equal(formatConvertedMarketPrice(0.03815, 'JPY', 'ja'), '¥0.03815');
  assert.equal(formatConvertedMarketPrice(81596.41, 'USD', 'en'), '$81,596.41');
  assert.equal(formatConvertedMarketPrice(81596.41, 'USD', 'ko'), '$81,596.41');
  assert.equal(formatConvertedMarketPrice(0.00000281, 'USD', 'en'), '$0.00000281');
  assert.equal(formatConvertedMarketPrice(null, 'KRW', 'ko'), '—');
});

test('market activity uses localized compact units without losing small fractional volumes', () => {
  assert.equal(formatMarketActivity(123456789, 'KRW', 'ko'), '1.2억 KRW');
  assert.equal(formatMarketActivity(123456789, 'USD', 'en'), '123.5m USD');
  assert.equal(formatMarketActivity(41000, 'BTC', 'ko'), '4.1만 BTC');
  assert.equal(formatMarketActivity(0.125, 'BTC', 'en'), '0.125 BTC');
  assert.equal(formatMarketActivity(0.00000281, 'BTC', 'en'), '0.00000281 BTC');
  assert.equal(formatMarketActivity(0, 'USD', 'en'), '0 USD');
  for (const value of [undefined, null, NaN, Infinity, -1]) {
    assert.equal(formatMarketActivity(value, 'KRW', 'ko'), '—');
  }
});
