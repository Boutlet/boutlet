import TickerModel, { type Ticker } from '~/.server/db/mongoose/models/ticker';
import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';
import { Exchange, type ExchangeType } from '~/common/constants';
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

export const getAllExchangeRates = async () => {
  const [
    eurUsdRate,
    gbpUsdRate,
    jpyUsdRate,
    krwUsdRate,
    cnyUsdRate,
    usdKrwRate,
    eurKrwRate,
    gbpKrwRate,
    jpyKrwRate,
    cnyKrwRate,
    usdJpyRate,
    eurJpyRate,
    gbpJpyRate,
    krwJpyRate,
    cnyJpyRate,
    btcUsdRate,
    ethUsdRate,
    usdtUsdRate,
    usdtKrwRate,
    usdcKrwRate,
    btcKrwRate,
    ethKrwRate,
    daiJpyRate,
    btcJpyRate,
    ethJpyRate,
  ] = await Promise.all([
    getExchangeRate(Exchange.FX_IDC, 'EUR', 'USD'),
    getExchangeRate(Exchange.FX_IDC, 'GBP', 'USD'),
    getExchangeRate(Exchange.FX_IDC, 'JPY', 'USD'),
    getExchangeRate(Exchange.FX_IDC, 'KRW', 'USD'),
    getExchangeRate(Exchange.FX_IDC, 'CNY', 'USD'),
    getExchangeRate(Exchange.FX_IDC, 'USD', 'KRW'),
    getExchangeRate(Exchange.FX_IDC, 'EUR', 'KRW'),
    getExchangeRate(Exchange.FX_IDC, 'GBP', 'KRW'),
    getExchangeRate(Exchange.FX_IDC, 'JPY', 'KRW'),
    getExchangeRate(Exchange.FX_IDC, 'CNY', 'KRW'),
    getExchangeRate(Exchange.FX_IDC, 'USD', 'JPY'),
    getExchangeRate(Exchange.FX_IDC, 'EUR', 'JPY'),
    getExchangeRate(Exchange.FX_IDC, 'GBP', 'JPY'),
    getExchangeRate(Exchange.FX_IDC, 'KRW', 'JPY'),
    getExchangeRate(Exchange.FX_IDC, 'CNY', 'JPY'),
    getExchangeRate(Exchange.COINBASE, 'BTC', 'USD'),
    getExchangeRate(Exchange.COINBASE, 'ETH', 'USD'),
    getExchangeRate(Exchange.COINBASE, 'USDT', 'USD'),
    getExchangeRate(Exchange.UPBIT, 'USDT', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'USDC', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'BTC', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'ETH', 'KRW'),
    getExchangeRate(Exchange.BITBANK, 'DAI', 'JPY'),
    getExchangeRate(Exchange.BITBANK, 'BTC', 'JPY'),
    getExchangeRate(Exchange.BITBANK, 'ETH', 'JPY'),
  ]);
  return {
    eurUsd: eurUsdRate?.rate ?? 1.1,
    gbpUsd: gbpUsdRate?.rate ?? 1.25,
    jpyUsd: jpyUsdRate?.rate ?? 0.0075,
    krwUsd: krwUsdRate?.rate ?? 0.00075,
    cnyUsd: cnyUsdRate?.rate ?? 0.14,
    usdKrw: usdKrwRate?.rate ?? 1350,
    eurKrw: eurKrwRate?.rate ?? 1450,
    gbpKrw: gbpKrwRate?.rate ?? 1700,
    jpyKrw: jpyKrwRate?.rate ?? 1.0,
    cnyKrw: cnyKrwRate?.rate ?? 190,
    usdJpy: usdJpyRate?.rate ?? 130,
    eurJpy: eurJpyRate?.rate ?? 145,
    gbpJpy: gbpJpyRate?.rate ?? 160,
    krwJpy: krwJpyRate?.rate ?? 0.0095,
    cnyJpy: cnyJpyRate?.rate ?? 19,
    btcUsd: btcUsdRate?.rate ?? 117000,
    ethUsd: ethUsdRate?.rate ?? 4800,
    usdtUsd: usdtUsdRate?.rate ?? 0.999,
    usdtKrw: usdtKrwRate?.rate ?? 1350,
    usdcKrw: usdcKrwRate?.rate ?? 1350,
    btcKrw: btcKrwRate?.rate ?? 160000000,
    ethKrw: ethKrwRate?.rate ?? 6600000,
    daiJpy: daiJpyRate?.rate ?? 130,
    btcJpy: btcJpyRate?.rate ?? 18000000,
    ethJpy: ethJpyRate?.rate ?? 650000,
  };
};
