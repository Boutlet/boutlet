import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';
import { formatUnits } from 'viem';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { OrderDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'orders');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function ServiceOrders() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const items = (data.payload as { items: OrderDto[] }).items;
  return (
    <ServiceShell title={copy.details}>
      <p className="text-sm text-muted-foreground">{copy.refundWindow}</p>
      <div className="space-y-3">
        {items.map((order) => (
          <Link
            key={order.id}
            to={`/services/orders/${order.id}`}
            className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle p-4"
          >
            <span>
              {formatUnits(BigInt(order.priceAtomic), 18)} BOUT
              <small className="mt-1 block text-muted-foreground">{order.id}</small>
            </span>
            <span>{order.status}</span>
          </Link>
        ))}
        {!items.length && <p>{copy.empty}</p>}
      </div>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
