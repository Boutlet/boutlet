import { data, type LoaderFunctionArgs } from 'react-router';

import { isBoutletAppUserAgent } from '~/lib/native/boutlet-app';

import { getRequestContext } from '../lib/request-context';
import { env } from '../lib/utils';
import { getAllExchangeRates } from '../services/exchanges/tickers.service';
import { withControllerErrorLog } from '../services/logs/error-log.service';

export const rootLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'rootLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const googleAnalyticsMeasurementId =
      env('GOOGLE_ANALYTICS_ENABLED') === 'true'
        ? env('GOOGLE_ANALYTICS_MEASUREMENT_ID')
        : null;
    // sync 데이터
    const [t, user, exchangeRates] = await Promise.all([
      ctx.localize('common'),
      ctx.getUser(),
      getAllExchangeRates(),
    ]);
    const awsCfDomainUrl = env('AWS_CF_DOMAIN_URL');
    return data({
      // sync 데이터
      googleAnalyticsMeasurementId,
      t,
      lang: ctx.getLanguage(),
      ssrTheme: ctx.getTheme(),
      currency: ctx.getCurrency(),
      exchangeRates,
      user,
      awsCfDomainUrl,
      cookie: request.headers.get('cookie') ?? '',
      // 앱 WebView에서는 OAuth 로그인을 숨기고 이메일 인증 코드만 쓴다.
      boutletApp: isBoutletAppUserAgent(request.headers.get('user-agent')),
      // async 데이터
    });
  },
);
