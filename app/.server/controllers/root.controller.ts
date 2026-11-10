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
      boutletApp: isBoutletAppUserAgent(request.headers.get('user-agent')),
      curationUiEnabled: env('CURATION_UI_ENABLED', 'false') === 'true',
      // Web-only rollout switch; unsupported app versions keep email login available.
      mobileGoogleLoginEnabled: env('MOBILE_GOOGLE_LOGIN_ENABLED', 'true') !== 'false',
      mobileAppleLoginEnabled: env('MOBILE_APPLE_LOGIN_ENABLED', 'true') !== 'false',
      // async 데이터
    });
  },
);
