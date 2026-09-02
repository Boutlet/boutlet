import { data, type LoaderFunctionArgs } from 'react-router';

import type { Language } from '~/common/config';
import { normalizeLocale } from '~/lib/utils';

import { localize } from '../lib/localization';
import { env } from '../lib/utils';
import { searchChannelsList } from '../services/channels/channels-list.service';
import {
  currencyCookie,
  languageCookie,
  themeCookie,
} from '../services/cookies/cookie.service';
import { searchPostsList } from '../services/posts/posts-list.service';
import { getUserSessionData } from '../services/users/user.service';

export const rootLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const googleAnalyticsMeasurementId =
    env('GOOGLE_ANALYTICS_ENABLED') === 'true'
      ? env('GOOGLE_ANALYTICS_MEASUREMENT_ID')
      : null;
  const { langOrSlug } = params;
  const urlLocale = normalizeLocale(langOrSlug ?? '');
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
  const [t, { language }, { theme }, { currency }, user, rootInit] = await Promise.all([
    localize(request, 'common', urlLocale),
    languageCookie(request),
    themeCookie(request),
    currencyCookie(request),
    getUserSessionData(request),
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
    lang: (urlLocale || language) as Language,
    ssrTheme: theme,
    currency,
    user,
    rootInit,
    awsCfDomainUrl,
    cookie: request.headers.get('cookie') ?? '',
    // async 데이터
  });
};
