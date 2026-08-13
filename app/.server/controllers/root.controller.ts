import { data, type LoaderFunctionArgs } from 'react-router';

import type { Language } from '~/common/config';
import { getHomeUrlLocale } from '~/lib/seo/home-meta';
import { normalizePostI18nLocale } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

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

export const rootLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const googleAnalyticsMeasurementId =
    env('GOOGLE_ANALYTICS_ENABLED') === 'true'
      ? env('GOOGLE_ANALYTICS_MEASUREMENT_ID')
      : null;
  const homeUrlLocale = getHomeUrlLocale(new URL(request.url).pathname);
  const { langOrSlug } = params;
  const urlLocale = normalizePostI18nLocale(langOrSlug ?? '');
  // rootInit
  const rootInitPromises = Promise.all([
    // 최근 포스팅한 채널 리스트
    searchChannelsList({ limit: 10, orderBy: 'latest-post' }),
    // 인기 포스트
    searchPostsList({ limit: 10, orderBy: 'reaction-comment-desc', recentDays: 7 }),
    // 신규 채널
    searchChannelsList({
      limit: 10,
      orderBy: 'recent-post',
      recentDays: 90,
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
    localize(request, 'common', homeUrlLocale || urlLocale),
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
    googleAnalyticsMeasurementId,
    t,
    pathName,
    pageName,
    lang: (homeUrlLocale || urlLocale || language) as Language,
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
