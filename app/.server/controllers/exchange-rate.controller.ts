import { Exchange } from '~/common/constants';

import { toJson } from '../lib/utils';
import { getExchangeRate } from '../services/exchanges/tickers.service';

export const ExchangeRateLoader = async () => {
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
    btcUsdRate,
    ethUsdRate,
    usdtUsdRate,
    usdtKrwRate,
    usdcKrwRate,
    btcKrwRate,
    ethKrwRate,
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
    getExchangeRate(Exchange.COINBASE, 'BTC', 'USD'),
    getExchangeRate(Exchange.COINBASE, 'ETH', 'USD'),
    getExchangeRate(Exchange.COINBASE, 'USDT', 'USD'),
    getExchangeRate(Exchange.UPBIT, 'USDT', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'USDC', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'BTC', 'KRW'),
    getExchangeRate(Exchange.UPBIT, 'ETH', 'KRW'),
  ]);
  return toJson({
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
    btcUsd: btcUsdRate?.rate ?? 117000,
    ethUsd: ethUsdRate?.rate ?? 4800,
    usdtUsd: usdtUsdRate?.rate ?? 0.999,
    usdtKrw: usdtKrwRate?.rate ?? 1350,
    usdcKrw: usdcKrwRate?.rate ?? 1350,
    btcKrw: btcKrwRate?.rate ?? 160000000,
    ethKrw: ethKrwRate?.rate ?? 6600000,
  });
};
