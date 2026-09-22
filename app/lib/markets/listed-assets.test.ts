import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';
import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import {
  isListedOnVenue,
  listedMarketAssets,
  shouldScanAnotherListedPage,
} from './listed-assets';

const venue = { exchange: 'upbit', quote: 'KRW' };

function asset(symbol: string) {
  return { symbol } as CryptoAsset;
}

function ticker(
  base: string,
  values: Partial<WarehouseTicker> = {},
): WarehouseTicker {
  return {
    market: `${values.exchange ?? 'upbit'}:spot:${base}-${values.quote ?? 'KRW'}`,
    exchange: 'upbit',
    type: 'spot',
    pair: `${base}-KRW`,
    base,
    quote: 'KRW',
    lastPrice: 1,
    updatedAt: '2026-09-22T00:00:00.000Z',
    lastPriceChange: 0,
    lastPriceChangePercent: 0,
    volume24h: 1,
    volumeQuote24h: 1,
    ...values,
  };
}

describe('listed market assets', () => {
  it('keeps only spot markets on the selected exchange and quote', () => {
    assert.equal(isListedOnVenue(ticker('BTC'), venue), true);
    assert.equal(isListedOnVenue(ticker('BTC', { type: 'futures' }), venue), false);
    assert.equal(isListedOnVenue(ticker('BTC', { quote: 'USDT' }), venue), false);
    assert.equal(
      isListedOnVenue(ticker('BTC', { exchange: 'bithumb' }), venue),
      false,
    );
    assert.deepEqual(
      listedMarketAssets(
        [asset('BTC'), asset('ETH'), asset('RLB')],
        [
          ticker('BTC'),
          ticker('ETH'),
          ticker('RLB', { exchange: 'binance', quote: 'USDT' }),
        ],
        venue,
      ).map((item) => item.symbol),
      ['BTC', 'ETH'],
    );
  });

  it('scans more warehouse pages until a full listed page or the cursor ends', () => {
    assert.equal(shouldScanAnotherListedPage(12, 'next', 0, 20, 3), true);
    assert.equal(shouldScanAnotherListedPage(20, 'next', 0, 20, 3), false);
    assert.equal(shouldScanAnotherListedPage(12, null, 0, 20, 3), false);
    assert.equal(shouldScanAnotherListedPage(12, 'next', 2, 20, 3), false);
  });
});
