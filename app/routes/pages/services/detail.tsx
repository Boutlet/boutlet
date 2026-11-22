import { useEffect, useRef, useState } from 'react';
import {
  data as routeData,
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useNavigate,
  useSearchParams,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { loadVerifiedServiceWallets } from '~/.server/services/paid-services/registration-choices.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceCuration } from '~/components/domain/paid-services/service-curation';
import { ServiceInput } from '~/components/domain/paid-services/service-input';
import { ServiceThumbnailImage } from '~/components/domain/paid-services/service-thumbnail-image';
import {
  privateServiceMeta,
  ServiceError,
  ServiceSelect,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import {
  servicePrice,
  serviceText,
} from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { buyerCopy } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { buildServiceInput, serviceInputFields } from '~/lib/paid-services/input';
import type {
  EntitlementDto,
  OrderDto,
  RunDto,
  ServiceDto,
} from '~/lib/paid-services/types';
export async function loader(args: LoaderFunctionArgs) {
  const result = await servicePageLoader(args, 'detail');
  const service = result.data.payload as ServiceDto;
  const wallets =
    result.data.viewerId && service.curationPoolAvailable
      ? await loadVerifiedServiceWallets(result.data.viewerId)
      : [];
  return routeData({ ...result.data, wallets }, { headers: SERVICE_PRIVATE_HEADERS });
}
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
function ServiceDetailContent({ requestedPlan }: { requestedPlan: string }) {
  const data = useLoaderData<typeof loader>();
  const service = data.payload as ServiceDto;
  const copy = serviceCopy(data.language);
  const buyer = buyerCopy(data.language);
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [entitlements, setEntitlements] = useState<EntitlementDto[]>([]);
  const [searchParams] = useSearchParams();
  const entitlementId = searchParams.get('entitlementId');
  const enabledPlans = service.plans.filter((plan) => plan.enabled);
  const [selectedPlanId, setPlanId] = useState(requestedPlan);
  const planId =
    enabledPlans.find((plan) => plan.id === selectedPlanId)?.id ??
    enabledPlans[0]?.id ??
    '';
  const operation = useRef<{ fingerprint: string; key: string } | null>(null);
  useEffect(() => {
    if (!data.viewerId) return;
    const controller = new AbortController();
    void serviceRequest<{ items: EntitlementDto[] }>('service-entitlements', {
      query: new URLSearchParams({
        serviceId: service.id,
        ...(entitlementId ? { entitlementId } : {}),
      }),
      signal: controller.signal,
    })
      .then((result) => setEntitlements(result.items))
      .catch(() => {});
    return () => controller.abort();
  }, [data.viewerId, service.id, entitlementId]);
  const owned = entitlements.find(
    (item) =>
      (!entitlementId || item.id === entitlementId) &&
      item.serviceId === service.id &&
      item.serviceVersionId === service.versionId &&
      item.status === 'ACTIVE' &&
      BigInt(item.grantedUnits) -
        BigInt(item.reservedUnits) -
        BigInt(item.consumedUnits) -
        BigInt(item.revokedUnits) >
        0n,
  );
  let schemaValid = true;
  try {
    serviceInputFields(service.inputSchema);
  } catch {
    schemaValid = false;
  }
  function key(fingerprint: string) {
    if (operation.current?.fingerprint !== fingerprint)
      operation.current = { fingerprint, key: crypto.randomUUID() };
    return operation.current.key;
  }
  async function buy() {
    if (busy || !planId) return;
    setBusy(true);
    setError('');
    try {
      const order = await serviceRequest<OrderDto>('service-orders', {
        body: {
          serviceId: service.id,
          serviceVersionId: service.versionId,
          planId,
          idempotencyKey: key(`buy:${service.id}:${service.versionId}:${planId}`),
        },
      });
      void navigate(`/services/orders/${order.id}`);
    } catch {
      setError(copy.failed);
    } finally {
      setBusy(false);
    }
  }
  async function run(source: 'PAID' | 'TRIAL') {
    if (
      busy ||
      (source === 'PAID' ? !owned : !service.trial.enabled || !data.features.trial)
    )
      return;
    setError('');
    let input: Record<string, unknown>;
    try {
      input = buildServiceInput(service.inputSchema, values);
    } catch {
      setError(copy.checkInput);
      return;
    }
    setBusy(true);
    try {
      const request = {
        serviceId: service.id,
        serviceVersionId: service.versionId,
        source,
        locale: data.language,
        input,
        ...(source === 'PAID' && owned ? { entitlementId: owned.id } : {}),
      };
      const result = await serviceRequest<RunDto>('service-runs', {
        body: { ...request, idempotencyKey: key(JSON.stringify(request)) },
      });
      void navigate(`/services/runs/${result.id}`);
    } catch {
      setError(copy.failed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ServiceShell title={serviceText(service.title, data.language)}>
      <ServiceThumbnailImage
        thumbnail={service.thumbnail}
        className="aspect-[2.6] max-h-72 w-full rounded-2xl bg-neutral-soft object-cover"
      />
      <p className="text-muted-foreground">
        {serviceText(service.description, data.language)}
      </p>
      <div className="rounded-2xl border border-border-subtle bg-surface p-5">
        <p className="text-sm">{copy.escrow}</p>
        <p className="mt-2 text-sm text-muted-foreground">{copy.refundWindow}</p>
      </div>
      {error && <ServiceError message={error} />}
      {!data.viewerId ? (
        <p>{copy.signIn}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-56">
              <ServiceSelect
                label={buyer.asset}
                value={planId}
                onChange={setPlanId}
                disabled={busy || enabledPlans.length === 0}
                options={enabledPlans.map((plan) => ({
                  value: plan.id,
                  label: `${servicePrice(plan)} / ${copy.perRun}${plan.networkName ? ` · ${plan.networkName}` : ''}`,
                }))}
              />
            </div>
            <Button
              onClick={() => void buy()}
              disabled={
                busy ||
                !data.features.checkout ||
                !planId ||
                service.versionId !== service.currentVersionId
              }
            >
              {copy.buy}
            </Button>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (owned || !entitlementId) void run(owned ? 'PAID' : 'TRIAL');
            }}
            className="space-y-5 rounded-2xl border border-border-subtle p-5"
          >
            <h2 className="font-semibold">{copy.input}</h2>
            <p className="text-sm text-muted-foreground">{copy.safety}</p>
            {schemaValid ? (
              <ServiceInput
                schema={service.inputSchema}
                values={values}
                onChange={setValues}
                disabled={busy}
              />
            ) : (
              <ServiceError message={copy.unavailable} />
            )}
            <div className="flex flex-wrap gap-3">
              {owned && (
                <Button type="submit" disabled={busy || !schemaValid}>
                  {copy.run}
                </Button>
              )}
              {service.trial.enabled && data.features.trial && (
                <Button
                  type="button"
                  appearance="outline"
                  onClick={() => void run('TRIAL')}
                  disabled={busy || !schemaValid}
                >
                  {copy.trial}
                </Button>
              )}
            </div>
          </form>
        </>
      )}
      <p className="text-sm text-muted-foreground">{copy.retained}</p>
      <Link className="text-brand-text" to="/services/results">
        {copy.history} →
      </Link>
      {service.curationPoolAvailable && (
        <ServiceCuration serviceId={service.id} wallets={data.wallets} />
      )}
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';

export default function ServiceDetail() {
  const data = useLoaderData<typeof loader>();
  const service = data.payload as ServiceDto;
  const [searchParams] = useSearchParams();
  const requestedPlan = searchParams.get('plan') ?? '';
  return (
    <ServiceDetailContent
      key={`${service.id}:${service.versionId}:${requestedPlan}`}
      requestedPlan={requestedPlan}
    />
  );
}
