import TickerModel, { type Ticker } from '~/.server/db/mongoose/models/ticker';
import { getRedisJson, RedisDB } from '~/.server/lib/redis';
import type { Exchange, ExchangeType } from '~/common/constants';
import type { Lean } from '~/common/types';

interface FindTickersArgs {
  exchanges?: Exchange[];
  markets?: string[];
  type?: ExchangeType;
  pairs?: string[];
  bases?: string[];
  quotes?: string[];
  lastPriceMin?: number;
  lastPriceMax?: number;
}

export const findTickers = async ({
  exchanges,
  markets,
  type,
  pairs,
  bases,
  quotes,
  lastPriceMin,
  lastPriceMax,
}: FindTickersArgs) => {
  const result = await TickerModel()
    .find({
      ...(exchanges && { exchange: { $in: exchanges } }),
      ...(markets && { market: { $in: markets } }),
      ...(type && { type }),
      ...(pairs && { pair: { $in: pairs } }),
      ...(bases && { base: { $in: bases } }),
      ...(quotes && { quote: { $in: quotes } }),
      ...(lastPriceMin !== undefined && { lastPrice: { $gte: lastPriceMin } }),
      ...(lastPriceMax !== undefined && { lastPrice: { $lte: lastPriceMax } }),
    })
    .lean<Lean<Ticker[]>>();
  return {
    items: result,
  };
};

export const getExchangeRate = async (
  exchange: Exchange,
  base: string,
  quote: string,
): Promise<{ rate: number; updatedAt: string } | null> => {
  return getRedisJson(`exchangeRate:${exchange}:${base}-${quote}`, RedisDB.DATA);
};
