import { useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceRegistration } from '~/components/domain/paid-services/service-registration';
import {
  privateServiceMeta,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ServiceDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'seller');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
export default function SellerServices() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const [items, setItems] = useState((data.payload as { items: ServiceDto[] }).items);
  const [open, setOpen] = useState(false);
  return (
    <ServiceShell title={copy.seller}>
      <Button onClick={() => setOpen(!open)}>{copy.register}</Button>
      {open && (
        <ServiceRegistration
          onSaved={(service) => {
            setItems([service, ...items]);
            setOpen(false);
          }}
        />
      )}
      <div className="space-y-3">
        {items.map((item) => (
          <Link
            className="flex justify-between rounded-xl border border-border-subtle p-4"
            key={item.id}
            to={`/services/seller/${item.id}`}
          >
            <span>{serviceText(item.title, data.language)}</span>
            <span className="text-sm text-muted-foreground">{item.status}</span>
          </Link>
        ))}
      </div>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
