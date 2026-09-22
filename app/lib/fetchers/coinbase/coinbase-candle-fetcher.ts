import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import { coinbaseJwt } from './coinbase-jwt';
import {
  checkCoinbaseError,
  COINBASE_API_URL,
  COINBASE_V3_API_URL,
} from './coinbase-util';
import type {
  CoinbaseCandle,
  CoinbaseGranularity,
  CoinbaseV3Candle,
  CoinbaseV3Granularity,
} from './types/coinbase-candle';

// * 캔들 조회
// https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles#get-product-candles
interface FetchCoinbaseCandlesArgs {
  signal?: AbortSignal;
  granularity: CoinbaseGranularity;
  productId: string; // BTC-USD
  start?: string; // ISO 8601 timestamp
  end?: string; // ISO 8601 timestamp
}

export const fetchCoinbaseCandles = async ({
  signal,
  granularity,
  productId,
  start,
  end,
}: FetchCoinbaseCandlesArgs) => {
  const path = `/products/${productId}/candles`;
  const query = formatQuery({
    granularity,
    start,
    end,
  });
  const data = await fetchJson(`${COINBASE_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkCoinbaseError(data);

  const result: ItemsData<CoinbaseCandle> = {
    total: data.length,
    items: data,
  };
  return result;
};

// * V3 캔들 조회 (JWT 필요)
// https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/rest-api/public/get-public-product-candles
interface FetchCoinbaseV3CandlesArgs {
  signal?: AbortSignal;
  granularity: CoinbaseV3Granularity;
  productId: string; // BTC-USD
  start?: string; // ISO 8601 timestamp
  end?: string; // ISO 8601 timestamp
  limit?: number; // 1~350
}

export const fetchCoinbaseV3Candles = async ({
  signal,
  granularity,
  productId,
  start,
  end,
  limit,
}: FetchCoinbaseV3CandlesArgs) => {
  const path = `/api/v3/brokerage/market/products/${productId}/candles`;
  const query = formatQuery({
    granularity,
    start,
    end,
    limit,
  });
  const jwtPath = path + (query ? `?${query}` : '');
  signal?.throwIfAborted();
  const jwt = await coinbaseJwt(jwtPath, 'GET');
  signal?.throwIfAborted();
  if (!jwt) throw new Error('Failed to get Coinbase JWT');
  const data = await fetchJson(`${COINBASE_V3_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
    headers: {
      Authorization: `Bearer ${jwt}`,
    },
  });
  checkCoinbaseError(data);

  const result: ItemsData<CoinbaseV3Candle> = {
    total: data.candles.length,
    items: data.candles,
  };
  return result;
};
