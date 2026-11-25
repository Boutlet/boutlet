import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { purchasePageLoader } from '~/.server/services/outlet/purchase-page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { PurchaseHistory } from '~/components/domain/outlet/purchase-history';
import type { ServicePage } from '~/components/domain/paid-services/buyer-history';
import { privateServiceMeta } from '~/components/domain/paid-services/service-ui';
import type { PurchaseDto } from '~/lib/outlet/purchases';

export const loader = (args: LoaderFunctionArgs) => purchasePageLoader(args);
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function PurchasesPage() {
  const data = useLoaderData<typeof loader>();
  return (
    <PurchaseHistory
      key={data.viewerId}
      initial={data.payload as ServicePage<PurchaseDto>}
      language={data.language}
    />
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
