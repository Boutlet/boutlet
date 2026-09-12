import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '../lib/request-context';
import { env } from '../lib/utils';
import { searchChannelsList } from '../services/channels/channels-list.service';
import { withControllerErrorLog } from '../services/logs/error-log.service';
import { searchPostsList } from '../services/posts/posts-list.service';

export const rootLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'rootLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const googleAnalyticsMeasurementId =
      env('GOOGLE_ANALYTICS_ENABLED') === 'true'
        ? env('GOOGLE_ANALYTICS_MEASUREMENT_ID')
        : null;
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
    const [t, user, rootInit] = await Promise.all([
      ctx.localize('common'),
      ctx.getUser(),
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
      lang: ctx.getLanguage(),
      ssrTheme: ctx.getTheme(),
      currency: ctx.getCurrency(),
      user,
      rootInit,
      awsCfDomainUrl,
      cookie: request.headers.get('cookie') ?? '',
      // async 데이터
    });
  },
);
