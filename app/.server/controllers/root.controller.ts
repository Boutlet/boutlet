import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '../lib/request-context';
import { env } from '../lib/utils';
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
    const [t, user] = await Promise.all([ctx.localize('common'), ctx.getUser()]);
    const awsCfDomainUrl = env('AWS_CF_DOMAIN_URL');
    return data({
      // sync 데이터
      googleAnalyticsMeasurementId,
      t,
      lang: ctx.getLanguage(),
      ssrTheme: ctx.getTheme(),
      currency: ctx.getCurrency(),
      user,
      awsCfDomainUrl,
      cookie: request.headers.get('cookie') ?? '',
      // async 데이터
    });
  },
);
