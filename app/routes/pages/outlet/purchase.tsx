import { type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { purchasePageLoader } from '~/.server/services/outlet/purchase-page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { PurchaseDetail } from '~/components/domain/outlet/purchase-detail';
import { privateServiceMeta } from '~/components/domain/paid-services/service-ui';
import type { PurchaseDto } from '~/lib/outlet/purchases';

export const loader = (args: LoaderFunctionArgs) => purchasePageLoader(args, true);
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function PurchasePage() {
  const data = useLoaderData<typeof loader>();
  const purchase = data.payload as PurchaseDto;
  return (
    <PurchaseDetail
      key={`${data.viewerId}:${purchase.kind}:${purchase.id}`}
      initial={purchase}
      language={data.language}
      viewerId={data.viewerId}
    />
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
