import { Exchange, ExchangeType } from '~/common/constants';
import type { ItemsData } from '~/common/types';

import { fetchBinanceCandles } from '../binance/binanace-candle-fetcher';
import { candleUnitToBinance } from '../binance/binance-util';
import { fetchBitbankCandles } from '../bitbank/bitbank-candle-fetcher';
import { candleUnitToBitbank } from '../bitbank/bitbank-util';
import { fetchBithumbCandles } from '../bithumb/bithumb-candle-fetcher';
import { candleUnitToBithumb, toBithumbMarket } from '../bithumb/bithumb-util';
import { fetchCoinbaseV3Candles } from '../coinbase/coinbase-candle-fetcher';
import { candleUnitToCoinbaseV3 } from '../coinbase/coinbase-util';
import { fetchKrakenCandles } from '../kraken/kraken-candle-fetcher';
import { candleUnitToKraken } from '../kraken/kraken-util';
import { fetchOkxCandles } from '../okx/okx-candle-fetcher';
import { candleUnitToOkx } from '../okx/okx-util';
import { fetchUpbitCandles } from '../upbit/upbit-candle-fetcher';
import { candleUnitToUpbit, toUpbitMarket } from '../upbit/upbit-utils';
import type { CommonCandleUnit } from './types/types';

export interface CommonCandle {
  type?: ExchangeType; // 없으면 기본 SPOT
  pair?: string; // ex: BTC-USD, 필요한 경우
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  quoteVolume?: number;
  timestamp: number; // unix ms
}

// * 공통 캔들 조회
interface FetchCommonCandleArgs {
  signal?: AbortSignal;
  exchange: Exchange;
  type?: ExchangeType;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  limit?: number;
}

const NATIVE_TEN_MINUTE = new Set([Exchange.UPBIT, Exchange.BITHUMB]);

function aggregateCandles(items: CommonCandle[], intervalMs: number, limit: number) {
  const groups = new Map<number, CommonCandle>();
  for (const candle of items) {
    const timestamp = Math.floor(candle.timestamp / intervalMs) * intervalMs;
    const existing = groups.get(timestamp);
    if (!existing) {
      groups.set(timestamp, { ...candle, timestamp });
      continue;
    }
    existing.high = Math.max(existing.high, candle.high);
    existing.low = Math.min(existing.low, candle.low);
    existing.close = candle.close;
    existing.volume += candle.volume;
    if (candle.quoteVolume != null) {
      existing.quoteVolume = (existing.quoteVolume ?? 0) + candle.quoteVolume;
    }
  }
  return [...groups.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-limit);
}

export const fetchCommonCandle = async ({
  signal,
  exchange,
  // type = ExchangeType.SPOT,
  base,
  quote,
  unit,
  limit = 200,
}: FetchCommonCandleArgs) => {
  signal?.throwIfAborted();
  const sourceUnit =
    unit === '10m' && !NATIVE_TEN_MINUTE.has(exchange) ? '5m' : unit;
  const sourceLimit = sourceUnit === unit ? limit : Math.min(200, limit * 2);
  const result = await fetchExchangeCandles({
    signal,
    exchange,
    base,
    quote,
    unit: sourceUnit,
    limit: sourceLimit,
  });
  if (sourceUnit === unit) return result;
  return { items: aggregateCandles(result.items, 600_000, limit) };
};

const fetchExchangeCandles = async ({
  signal,
  exchange,
  base,
  quote,
  unit,
  limit = 200,
}: FetchCommonCandleArgs) => {
  switch (exchange) {
    case Exchange.COINBASE: {
      const granularity = candleUnitToCoinbaseV3(unit);
      const data = await fetchCoinbaseV3Candles({
        signal,
        productId: `${base}-${quote}`,
        granularity,
        limit,
      });
      const items: CommonCandle[] = data.items.reverse().map((candle) => ({
        type: ExchangeType.SPOT,
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
        volume: parseFloat(candle.volume),
        timestamp: parseInt(candle.start) * 1000,
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.BINANCE: {
      const interval = candleUnitToBinance(unit);
      const data = await fetchBinanceCandles({
        signal,
        symbol: `${base}${quote}`,
        interval,
        limit,
      });
      const items: CommonCandle[] = data.items.map((candle) => ({
        type: ExchangeType.SPOT,
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[5]),
        timestamp: candle[0],
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.UPBIT: {
      const [timeframe, upbitUnit] = candleUnitToUpbit(unit);
      const data = await fetchUpbitCandles({
        signal,
        timeframe,
        unit: upbitUnit,
        market: toUpbitMarket(base, quote),
        count: limit,
      });
      const items: CommonCandle[] = data.items.reverse().map((candle) => ({
        type: ExchangeType.SPOT,
        open: candle.opening_price,
        high: candle.high_price,
        low: candle.low_price,
        close: candle.trade_price,
        volume: candle.candle_acc_trade_volume,
        quoteVolume: candle.candle_acc_trade_price,
        timestamp: Date.parse(`${candle.candle_date_time_utc}Z`),
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.BITHUMB: {
      const [timeframe, bithumbUnit] = candleUnitToBithumb(unit);
      const data = await fetchBithumbCandles({
        signal,
        timeframe,
        unit: bithumbUnit,
        market: toBithumbMarket(base, quote),
        count: limit,
      });
      const items: CommonCandle[] = data.items.reverse().map((candle) => ({
        type: ExchangeType.SPOT,
        open: candle.opening_price,
        high: candle.high_price,
        low: candle.low_price,
        close: candle.trade_price,
        volume: candle.candle_acc_trade_volume,
        quoteVolume: candle.candle_acc_trade_price,
        timestamp: Date.parse(`${candle.candle_date_time_utc}Z`),
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.KRAKEN: {
      const krakenInterval = candleUnitToKraken(unit);
      const data = await fetchKrakenCandles({
        signal,
        interval: krakenInterval,
        pair: `${base}${quote}`,
      });
      const items: CommonCandle[] = data.items.slice(-limit).map((candle) => ({
        type: ExchangeType.SPOT,
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[6]),
        quoteVolume: parseFloat(candle[5]),
        timestamp: candle[0] * 1000,
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.OKX: {
      const okxBar = candleUnitToOkx(unit);
      const data = await fetchOkxCandles({
        signal,
        bar: okxBar,
        instId: `${base}-${quote}`,
        limit: String(limit),
      });
      const items: CommonCandle[] = data.items.reverse().map((candle) => ({
        type: ExchangeType.SPOT,
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[5]),
        quoteVolume: parseFloat(candle[6]),
        timestamp: parseInt(candle[0], 10),
      }));
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    case Exchange.BITBANK: {
      const bitbankType = candleUnitToBitbank(unit);
      const data = await fetchBitbankCandles(
        `${base.toLowerCase()}_${quote.toLowerCase()}`,
        bitbankType,
        signal,
      );
      const items: CommonCandle[] = data.items
        .map((candle) => ({
          type: ExchangeType.SPOT,
          open: parseFloat(candle[0]),
          high: parseFloat(candle[1]),
          low: parseFloat(candle[2]),
          close: parseFloat(candle[3]),
          volume: parseFloat(candle[4]),
          timestamp: candle[5],
        }))
        .slice(-limit);
      const result: ItemsData<CommonCandle> = {
        items,
      };
      return result;
    }
    default: {
      throw new Error(`Unsupported exchange: ${exchange}`);
    }
  }
};
