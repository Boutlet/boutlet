import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import { BINANCE_API_URL, checkBinanceError } from './binance-util';
import type { BinanceCandle, BinanceCandleInterval } from './types/binance-candle';

// * 캔들 조회
// https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints#klinecandlestick-data
interface FetchBinanceCandlesArgs {
  signal?: AbortSignal;
  interval: BinanceCandleInterval;
  symbol: string; // BTCUSDT
  startTime?: number; // unix ms
  endTime?: number; // unix ms
  limit?: number; // default 500, max 1000
}

export const fetchBinanceCandles = async ({
  signal,
  interval,
  symbol,
  startTime,
  endTime,
  limit,
}: FetchBinanceCandlesArgs) => {
  const path = '/api/v3/klines';
  const query = formatQuery({
    interval,
    symbol,
    startTime,
    endTime,
    limit,
  });
  const data = await fetchJson(`${BINANCE_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkBinanceError(data);

  const result: ItemsData<BinanceCandle> = {
    total: data.length,
    items: data,
  };
  return result;
};
