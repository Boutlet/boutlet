import { data, type LoaderFunctionArgs } from 'react-router';

import { Exchange } from '~/common/constants';

import { localize } from '../lib/localization';
import type { CommonJson } from '../locales/types';
import {
  cryptoTickerCookie,
  currencyCookie,
  languageCookie,
  sideBarCookie,
  themeCookie,
} from '../services/cookie.service';
import { getExchangeRate } from '../services/exchanges/tickers.service';
import { getGlobalInitData } from '../services/global/global-init.service';
import { visit } from '../services/visitor/visitor.service';

export const rootLoader = async ({ request }: LoaderFunctionArgs) => {
  // async 데이터
  const globalInit = getGlobalInitData();
  // sync 데이터
  const [
    t,
    { language },
    { theme },
    { currency },
    { sideBar },
    { cryptoTicker },
    { visitor, headers, recentlyAiChats },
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
    localize<CommonJson>(request),
    languageCookie(request),
    themeCookie(request),
    currencyCookie(request),
    sideBarCookie(request),
    cryptoTickerCookie(request),
    visit(request),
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
  const pathName = new URL(request.url).pathname;
  const pageName = pathName.split('/').pop();
  return data(
    {
      // sync 데이터
      t,
      pathName,
      pageName,
      lang: language,
      ssrTheme: theme,
      currency,
      sideBar,
      cryptoTicker,
      visitor,
      recentlyAiChats,
      rates: {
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
      },
      // async 데이터
      globalInit,
    },
    { headers },
  );
};
