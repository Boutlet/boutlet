import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import {
  compareVenueQuoteVolume,
  decodeVenueVolumeCursor,
  encodeVenueVolumeCursor,
  nextVenueVolumeEntries,
  rankVenueTickers,
  venueVolumePageStart,
} from './venue-volume';

const venue = { exchange: 'upbit', quote: 'KRW' };

function ticker(
  base: string,
  volumeQuote24h: number,
  values: Partial<WarehouseTicker> = {},
) {
  return {
    market: `${values.exchange ?? 'upbit'}:spot:${base}-${values.quote ?? 'KRW'}`,
    exchange: 'upbit',
    type: 'spot',
    pair: `${base}-KRW`,
    base,
    quote: 'KRW',
    lastPrice: 1,
    updatedAt: '2026-10-28T00:00:00.000Z',
    lastPriceChange: 0,
    lastPriceChangePercent: 0,
    volume24h: 1,
    volumeQuote24h,
    ...values,
  } satisfies WarehouseTicker;
}

describe('selected-venue quote volume order', () => {
  it('ranks the selected venue by quote turnover, not base-coin count', () => {
    const ranked = rankVenueTickers(
      [
        ticker('PEPE', 7_710_000_000, { volume24h: 1_200_000_000_000 }),
        ticker('SHIB', 2_380_000_000, { volume24h: 366_560_000_000 }),
        ticker('USDC', 780_000_000),
        ticker('BTC', 58_830_000_000, { volume24h: 549.1 }),
        ticker('ETH', 29_360_000_000),
        ticker('USDT', 76_570_000_000),
        ticker('SOL', 11_380_000_000),
        ticker('XRP', 71_250_000_000),
        ticker('ADA', 3_970_000_000),
        ticker('BTC', 999, { exchange: 'binance', quote: 'USDT' }),
        ticker('ETH', 1, { type: 'futures' }),
      ],
      venue,
    );
    assert.deepEqual(
      ranked.map((item) => item.base),
      ['USDT', 'XRP', 'BTC', 'ETH', 'SOL', 'PEPE', 'ADA', 'SHIB', 'USDC'],
    );
  });

  it('keeps the higher quote turnover when a venue returns two markets for one base', () => {
    const ranked = rankVenueTickers(
      [ticker('BTC', 10), ticker('btc', 50), ticker('BTC', 40)],
      venue,
    );
    assert.equal(ranked.length, 1);
    assert.equal(ranked[0]?.base, 'BTC');
    assert.equal(ranked[0]?.volumeQuote24h, 50);
  });

  it('pages after the last listed symbol and skips bases without asset metadata', () => {
    const ranked = rankVenueTickers(
      [
        ticker('USDT', 90),
        ticker('XRP', 80),
        ticker('BTC', 70),
        ticker('ETH', 60),
        ticker('SOL', 50),
      ],
      venue,
    );
    const first = nextVenueVolumeEntries(
      ranked,
      new Set(['USDT', 'BTC', 'ETH', 'SOL']),
      0,
      2,
    );
    assert.deepEqual(
      first.entries.map((item) => item.base),
      ['USDT', 'BTC'],
    );
    const cursor = encodeVenueVolumeCursor(ranked[first.index - 1]!);
    const start = venueVolumePageStart(ranked, cursor);
    const second = nextVenueVolumeEntries(ranked, new Set(['ETH', 'SOL']), start, 2);
    assert.deepEqual(
      second.entries.map((item) => item.base),
      ['ETH', 'SOL'],
    );
    assert.equal(second.index, ranked.length);
  });

  it('continues from quote turnover when the cursor symbol is no longer listed', () => {
    const ranked = [ticker('BTC', 70), ticker('ETH', 60), ticker('SOL', 50)];
    const cursor = encodeVenueVolumeCursor({ base: 'XRP', volumeQuote24h: 80 });
    assert.equal(venueVolumePageStart(ranked, cursor), 0);
    assert.equal(
      venueVolumePageStart(
        ranked,
        encodeVenueVolumeCursor({ base: 'GONE', volumeQuote24h: 65 }),
      ),
      1,
    );
    assert.equal(venueVolumePageStart(ranked, 'warehouse-cursor'), 0);
    assert.equal(decodeVenueVolumeCursor('vq1.@@@'), null);
    assert.equal(compareVenueQuoteVolume(ranked[0]!, ranked[1]!) < 0, true);
  });
});
