import { data, type LoaderFunctionArgs } from 'react-router';

import { localize } from '../lib/localization';
import { env } from '../lib/utils';
import { searchChannelsList } from '../services/channels/channels-list.service';
import {
  cryptoTickerCookie,
  currencyCookie,
  languageCookie,
  themeCookie,
} from '../services/cookies/cookie.service';
import { getAllExchangeRates } from '../services/exchanges/tickers.service';
import { searchPostsList } from '../services/posts/posts-list.service';
import { loadSidebar } from '../services/sidebar/load-side-bar.service';
import { getUserSessionData } from '../services/users/user.service';

export const rootLoader = async ({ request }: LoaderFunctionArgs) => {
  // rootInit
  const rootInitPromises = Promise.all([
    // 최근 포스팅한 채널 리스트
    searchChannelsList({ limit: 10, orderBy: 'latest-post' }),
    // 인기 포스트
    searchPostsList({ limit: 10, orderBy: 'reaction-comment-desc', recentDays: 3 }),
    // 신규 채널
    searchChannelsList({
      limit: 10,
      orderBy: 'recent-post',
      recentDays: 30,
      onlyWithRecentPosts: true,
    }),
  ]);
  // sync 데이터
  const [
    t,
    { language },
    { theme },
    { currency },
    { cryptoTicker },
    { sideBar, feedChannels, selectedFeedChannel },
    user,
    rates,
    rootInit,
  ] = await Promise.all([
    localize(request, 'common'),
    languageCookie(request),
    themeCookie(request),
    currencyCookie(request),
    cryptoTickerCookie(request),
    loadSidebar(request),
    getUserSessionData(request),
    getAllExchangeRates(),
    rootInitPromises,
  ]);
  const pathName = new URL(request.url).pathname;
  const pathSplits = pathName.split('/');
  const pageName = pathSplits[3] ?? pathSplits[2] ?? pathSplits[1] ?? 'home';
  const awsCfDomainUrl = env('AWS_CF_DOMAIN_URL');
  return data({
    // sync 데이터
    t,
    pathName,
    pageName,
    lang: language,
    ssrTheme: theme,
    currency,
    cryptoTicker,
    sideBar,
    feedChannels,
    selectedFeedChannel,
    user,
    rates,
    rootInit,
    awsCfDomainUrl,
    cookie: request.headers.get('cookie') ?? '',
    // async 데이터
  });
};
