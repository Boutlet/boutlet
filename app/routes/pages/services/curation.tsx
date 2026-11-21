import { data, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { loadVerifiedServiceWallets } from '~/.server/services/paid-services/registration-choices.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceCuration } from '~/components/domain/paid-services/service-curation';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';

export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

export async function loader({ context, params }: LoaderFunctionArgs) {
  const ctx = getRequestContext(context);
  const viewer = await ctx.getUser();
  if (!viewer)
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  if (!params.serviceId) throw new Response('Not found', { status: 404 });
  return data(
    { serviceId: params.serviceId, wallets: await loadVerifiedServiceWallets(viewer.id) },
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}

export default function ServiceCurationPage() {
  const { serviceId, wallets } = useLoaderData<typeof loader>();
  return (
    <ServiceShell>
      <ServiceCuration key={serviceId} serviceId={serviceId} wallets={wallets} />
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
