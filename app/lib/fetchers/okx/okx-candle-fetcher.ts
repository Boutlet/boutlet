import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import { checkOkxError, OKX_API_URL } from './okx-util';
import type { OkxCandle, OkxCandleInterval } from './types/okx-candle';

// * 캔들 조회
// https://www.okx.com/docs-v5/en/#order-book-trading-market-data-get-candlesticks
interface FetchOkxCandlesArgs {
  signal?: AbortSignal;
  bar: OkxCandleInterval;
  instId: string; // BTC-USDT
  after?: string; // unix ms
  before?: string; // unix ms
  limit?: string;
}

export const fetchOkxCandles = async ({
  signal,
  bar,
  instId,
  after,
  before,
  limit,
}: FetchOkxCandlesArgs) => {
  const path = '/api/v5/market/candles';
  const query = formatQuery({
    bar,
    instId,
    after,
    before,
    limit,
  });
  const response = await fetchJson(`${OKX_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkOkxError(response);

  const result: ItemsData<OkxCandle> = {
    items: response.data,
  };
  return result;
};
