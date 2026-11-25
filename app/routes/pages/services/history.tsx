import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { type ServicePage } from '~/components/domain/paid-services/buyer-history';
import { FilteredServiceHistory } from '~/components/domain/paid-services/service-run-history';
import { privateServiceMeta } from '~/components/domain/paid-services/service-ui';
import type { RunDto } from '~/lib/paid-services/types';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'history');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

export default function ServiceHistory() {
  const data = useLoaderData<typeof loader>();
  return (
    <FilteredServiceHistory
      key={`${data.viewerId}:${data.historyServiceId ?? ''}`}
      initial={data.payload as ServicePage<RunDto>}
      language={data.language}
      serviceId={data.historyServiceId ?? undefined}
    />
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
