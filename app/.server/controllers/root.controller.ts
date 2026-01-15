import { data, type LoaderFunctionArgs } from 'react-router';

import { localize } from '../lib/localization';
import { env } from '../lib/utils';
import type { CommonJson } from '../locales/types';
import {
  cryptoTickerCookie,
  currencyCookie,
  languageCookie,
  sideBarCookie,
  themeCookie,
} from '../services/cookie.service';
import { getAllExchangeRates } from '../services/exchanges/tickers.service';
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
    { visitor, user, headers, recentlyAiChats },
    rates,
  ] = await Promise.all([
    localize<CommonJson>(request),
    languageCookie(request),
    themeCookie(request),
    currencyCookie(request),
    sideBarCookie(request),
    cryptoTickerCookie(request),
    visit(request),
    getAllExchangeRates(),
  ]);
  const pathName = new URL(request.url).pathname;
  const pathSplits = pathName.split('/');
  const pageName = pathSplits[2] ?? pathSplits[1] ?? 'home';
  const awsS3DomainUrl = env('AWS_S3_DOMAIN_URL');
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
      user,
      recentlyAiChats,
      rates,
      awsS3DomainUrl,
      cookie: request.headers.get('cookie') ?? '',
      // async 데이터
      globalInit,
    },
    { headers },
  );
};
