import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import { checkKrakenError, KRAKEN_API_URL } from './kraken-util';
import type { KrakenCandle, KrakenCandleInterval } from './types/kraken-candle';

// * 캔들 조회
// https://docs.kraken.com/api/docs/rest-api/get-ohlc-data
interface FetchKrakenCandlesArgs {
  signal?: AbortSignal;
  interval: KrakenCandleInterval;
  pair: string; // BTCUSD
  since?: number; // unix sec
  assetClass?: 'tokenized_asset';
}

export const fetchKrakenCandles = async ({
  signal,
  interval,
  pair,
  since,
  assetClass,
}: FetchKrakenCandlesArgs) => {
  const path = '/0/public/OHLC';
  const query = formatQuery({
    interval,
    pair,
    since,
    assetClass,
  });
  const response = await fetchJson(`${KRAKEN_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkKrakenError(response);

  const data = Object.values(response.result);
  if (data.length === 0) {
    return {
      items: [],
    };
  }

  const result: ItemsData<KrakenCandle> = {
    items: data[0] as KrakenCandle[],
  };
  return result;
};
