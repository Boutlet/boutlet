import { useState } from 'react';
import { type LoaderFunctionArgs, useLoaderData, useRevalidator } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServicePermissions } from '~/components/domain/paid-services/service-permissions';
import { ServiceRegistration } from '~/components/domain/paid-services/service-registration';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { ServiceDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'manage');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
function ManageServiceContent() {
  const data = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const copy = serviceCopy(data.language);
  const initial = data.payload as {
    service: ServiceDto;
    versions: Array<{
      id: string;
      reviewStatus: string;
      version: number;
      sellerAddress?: string;
      revenueAnchorPostId?: string;
      providerBinding?: Record<string, unknown>;
    }>;
  };
  const [service, setService] = useState(initial.service);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(false);
  async function submit(versionId: string) {
    setBusy(true);
    setError(false);
    try {
      const result = await serviceRequest<{ status: string }>(
        `seller/services/${service.id}/submit`,
        { body: { versionId } },
      );
      setStatus(result.status);
      void revalidator.revalidate();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ServiceShell title={serviceText(service.title, data.language)}>
      {error && <ServiceError message={copy.failed} />}
      <p>{status || service.status}</p>
      <p className="text-sm text-muted-foreground">{copy.sellerNotice}</p>
      <div className="flex gap-3">
        <Button disabled={busy} onClick={() => void submit(service.versionId)}>
          {copy.submit}
        </Button>
        <Button appearance="outline" onClick={() => setEditing(!editing)}>
          {copy.newVersion}
        </Button>
      </div>
      {editing && (
        <ServiceRegistration
          existing={service}
          configuration={initial.versions.find(
            (version) => version.id === service.versionId,
          )}
          onSaved={(next) => {
            setService(next);
            setEditing(false);
            setStatus(copy.saved);
            void revalidator.revalidate();
          }}
        />
      )}
      <ServicePermissions key={service.id} serviceId={service.id} />
      <ul className="space-y-2">
        {initial.versions.map((version) => (
          <li key={version.id} className="rounded-lg border border-border-subtle p-3">
            {copy.version} {version.version}: {version.reviewStatus}
          </li>
        ))}
      </ul>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';

export default function ManageService() {
  const data = useLoaderData<typeof loader>();
  const identity = data.payload as {
    id?: string;
    versionId?: string;
    service?: { id: string; versionId: string };
  };
  return (
    <ManageServiceContent
      key={
        identity.service
          ? `${identity.service.id}:${identity.service.versionId}`
          : `${identity.id}:${identity.versionId ?? ''}`
      }
    />
  );
}
