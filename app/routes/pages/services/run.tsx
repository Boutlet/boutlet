import { useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { BuyerBack } from '~/components/domain/paid-services/buyer-history';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import type { RunDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'run');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
const terminal = new Set([
  'SUCCEEDED',
  'FAILED',
  'FAILED_FINAL',
  'CANCELED',
  'CANCELLED',
]);
function ServiceRunPageContent() {
  const data = useLoaderData<typeof loader>();
  const copy = serviceCopy(data.language);
  const buyer = buyerCopy(data.language);
  const [run, setRun] = useState(data.payload as RunDto);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (terminal.has(run.status)) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        setRun(
          await serviceRequest<RunDto>(`service-runs/${run.id}`, {
            signal: controller.signal,
          }),
        );
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 5000);
    }
    timer = setTimeout(poll, 3000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [run.id, run.status]);
  async function refresh() {
    setError(false);
    try {
      setRun(await serviceRequest<RunDto>(`service-runs/${run.id}`));
    } catch {
      setError(true);
    }
  }
  async function cancel() {
    setBusy(true);
    setError(false);
    try {
      setRun(
        await serviceRequest<RunDto>(`service-runs/${run.id}/cancel`, {
          body: { idempotencyKey: `cancel_${run.id}` },
        }),
      );
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ServiceShell>
      <BuyerBack to="/services/results" label={buyer.history} />
      <h1 className="text-2xl font-semibold">
        {serviceText(run.serviceTitle ?? {}, data.language) || copy.results}
      </h1>
      {error && <ServiceError message={copy.failed} />}
      <p className="text-sm text-muted-foreground">
        {copy.status}: {runLabel(run.status, data.language)}
      </p>
      {run.resultId ? (
        <Button
          nativeButton={false}
          render={<Link to={`/services/results/${run.resultId}`} />}
        >
          {copy.ready}
        </Button>
      ) : (
        <p>{terminal.has(run.status) ? copy.failed : copy.processing}</p>
      )}
      <div className="flex flex-wrap gap-3">
        {run.source === 'PAID' && run.orderId && (
          <Button
            appearance="outline"
            nativeButton={false}
            render={<Link to={`/services/orders/${run.orderId}`} />}
          >
            {buyer.relatedOrder}
          </Button>
        )}
        <Button appearance="outline" onClick={() => void refresh()}>
          {copy.retry}
        </Button>
        {!terminal.has(run.status) && (
          <Button
            appearance="ghost"
            disabled={busy || run.status === 'CANCEL_PENDING'}
            onClick={() => void cancel()}
          >
            {copy.cancel}
          </Button>
        )}
      </div>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';

export default function ServiceRunPage() {
  const data = useLoaderData<typeof loader>();
  const identity = data.payload as {
    id?: string;
    versionId?: string;
    service?: { id: string; versionId: string };
  };
  return (
    <ServiceRunPageContent
      key={
        identity.service
          ? `${identity.service.id}:${identity.service.versionId}`
          : `${identity.id}:${identity.versionId ?? ''}`
      }
    />
  );
}
