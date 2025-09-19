// import { getRedisJson, RedisDB } from '~/.server/lib/redis';
import { getRedisJson, RedisDB, setRedisJson } from '~/.server/lib/redis';
import { type Exchange, ExchangeType } from '~/common/constants';
import {
  type CommonCandle,
  fetchCommonCandle,
} from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

// * 캔들 스틱 데이터 가져오기
interface GetCandlesArgs {
  exchange: Exchange;
  type?: ExchangeType;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  limit?: number;
}

export const getCandles = async ({
  exchange,
  type = ExchangeType.SPOT,
  base,
  quote,
  unit,
  limit,
}: GetCandlesArgs) => {
  const cacheKey = `candles:${exchange}:${type}:${base}-${quote}:${unit}:${limit}`;
  const cached = await getRedisJson<CommonCandle[]>(cacheKey, RedisDB.CACHE);
  if (cached) return { items: cached };

  const data = await fetchCommonCandle({
    exchange,
    type,
    base,
    quote,
    unit,
    limit,
  });
  await setRedisJson(cacheKey, data.items, { db: RedisDB.CACHE, expire: 5 });
  return data;
};
