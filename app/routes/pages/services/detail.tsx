import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  useLoaderData,
  useSearchParams,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { ServiceInput } from '~/components/domain/paid-services/service-input';
import { ServicePurchaseCard } from '~/components/domain/paid-services/service-purchase-card';
import { ServiceRecentHistory } from '~/components/domain/paid-services/service-run-history';
import { ServiceThumbnailImage } from '~/components/domain/paid-services/service-thumbnail-image';
import {
  privateServiceMeta,
  serviceContentClassName,
  ServiceError,
  serviceFullWidthClassName,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Avatar } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { useDirectServiceRun } from '~/hooks/use-web3/use-direct-service-run';
import {
  buyerCopy,
  runLabel,
  terminalServiceRunStatuses,
} from '~/lib/paid-services/buyer';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import { buildServiceInput, serviceInputFields } from '~/lib/paid-services/input';
import type { RunDto, ServiceDto } from '~/lib/paid-services/types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'detail');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

function ServiceCover({ service, language }: { service: ServiceDto; language: string }) {
  const title = serviceText(service.title, language);
  return (
    <header className={serviceFullWidthClassName + ' bg-surface-tinted text-foreground'}>
      <div
        className={
          serviceContentClassName +
          ' grid items-center gap-5 py-7 sm:py-9 ' +
          (service.thumbnail
            ? 'sm:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] sm:gap-10'
            : '')
        }
      >
        <div className="grid min-w-0 gap-3">
          {service.sellerName && (
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-text">
              <Avatar
                size="sm"
                src={service.sellerAvatarUrl ?? undefined}
                alt=""
                aria-hidden="true"
                fallback={Array.from(service.sellerName)[0]}
              />
              <span className="break-words">{service.sellerName}</span>
            </p>
          )}
          <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="max-w-prose leading-relaxed wrap-anywhere whitespace-pre-line text-foreground/75">
            {serviceText(service.description, language)}
          </p>
        </div>
        <ServiceThumbnailImage
          thumbnail={service.thumbnail}
          alt={title}
          className="aspect-video w-full rounded-xl border border-border object-cover shadow-lg"
        />
      </div>
    </header>
  );
}

type Source = RunDto['source'];
function ServiceDetailContent() {
  const { payload, viewerId, features, language } = useLoaderData<typeof loader>();
  const service = payload as ServiceDto;
  const copy = serviceCopy(language);
  const text = serviceDetailCopy(language);
  const buyer = buyerCopy(language);
  const [params] = useSearchParams();
  const originalPass = params.get('entitlementId');
  const [selectedPlan, setSelectedPlan] = useState(params.get('plan'));
  const direct = useDirectServiceRun(service.id, service.versionId, viewerId, language);
  const plans = service.plans.filter((plan) =>
    direct.pending
      ? plan.id === direct.pending.planId
      : plan.enabled && !!plan.escrowAddress,
  );
  const plan =
    plans.find((p) => p.id === (direct.pending?.planId ?? selectedPlan)) ?? plans[0];
  const canBuy =
    !!plan &&
    !originalPass &&
    features.checkout &&
    service.directRunEnabled &&
    service.currentVersionId === service.versionId;
  const trialEnabled =
    features.trial &&
    service.trial.enabled &&
    service.versionId === service.currentVersionId;
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<RunDto | null>(null);
  const submittingRef = useRef(false);
  const operation = useRef<{ fingerprint: string; key: string } | null>(null);
  const availability = useQuery({
    queryKey: ['service-usage', viewerId, service.id, service.versionId, originalPass],
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({ versionId: service.versionId });
      if (originalPass) query.set('entitlementId', originalPass);
      const response = await serviceRequest<ServiceDto>(`services/${service.id}`, {
        query,
        signal,
      });
      return response.viewerUsage ?? null;
    },
    initialData: service.viewerUsage,
    enabled: !!viewerId,
    staleTime: 10_000,
    gcTime: 0,
    retry: false,
  });
  const usage = availability.data;
  const hasTrial = Boolean(trialEnabled && usage && usage.trialRemaining > 0);
  const hasPass = Boolean(usage?.entitlementId);
  const tracking = useQuery({
    queryKey: ['service-detail-run', viewerId, submitted?.id],
    queryFn: ({ signal }) =>
      serviceRequest<RunDto>(`service-runs/${submitted!.id}`, { signal }),
    enabled: !!submitted && !terminalServiceRunStatuses.has(submitted.status),
    initialData: submitted ?? undefined,
    gcTime: 0,
    staleTime: 3000,
    retry: false,
    refetchInterval: ({ state }) =>
      state.data && terminalServiceRunStatuses.has(state.data.status) ? false : 4000,
  });
  const run = tracking.data ?? submitted;
  const processing = Boolean(run && !terminalServiceRunStatuses.has(run.status));
  const terminalId = run && !processing ? run.id : null;
  const { refetch: refreshUsage } = availability;
  useEffect(() => {
    if (terminalId) void refreshUsage();
  }, [terminalId, refreshUsage]);

  let schemaValid = true;
  try {
    serviceInputFields(service.inputSchema);
  } catch {
    schemaValid = false;
  }

  async function execute(selected: Source | 'DIRECT') {
    if (!viewerId) {
      openLoginDialog();
      return;
    }
    if (
      submittingRef.current ||
      processing ||
      direct.locked ||
      !direct.restored ||
      !schemaValid ||
      (selected === 'DIRECT'
        ? !canBuy
        : !usage ||
          availability.isError ||
          (selected === 'PAID'
            ? !hasPass || (originalPass && usage.entitlementId !== originalPass)
            : !hasTrial))
    )
      return;
    setError('');
    let input;
    try {
      input = buildServiceInput(service.inputSchema, values);
    } catch {
      setError(copy.checkInput);
      return;
    }
    if (selected === 'DIRECT') {
      submittingRef.current = true;
      try {
        await direct.run(plan, input);
      } finally {
        submittingRef.current = false;
      }
      return;
    }
    const request = {
      serviceId: service.id,
      serviceVersionId: service.versionId,
      source: selected,
      locale: language,
      input,
      ...(selected === 'PAID' ? { entitlementId: usage.entitlementId } : {}),
    };
    const fingerprint = JSON.stringify(request);
    if (operation.current?.fingerprint !== fingerprint)
      operation.current = { fingerprint, key: crypto.randomUUID() };
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await serviceRequest<RunDto>('service-runs', {
        body: { ...request, idempotencyKey: operation.current.key },
      });
      operation.current = null;
      setSubmitted(created);
      void refreshUsage();
    } catch (e) {
      if (e instanceof ServiceApiError && e.code === 'RUN_ALREADY_ACTIVE')
        setError(text.active);
      else if (
        e instanceof ServiceApiError &&
        [
          'TRIAL_UNAVAILABLE',
          'TRIAL_QUOTA_EXHAUSTED',
          'ENTITLEMENT_UNAVAILABLE',
          'NO_REMAINING_UNITS',
          'FUNDS_UNAVAILABLE',
        ].includes(e.code)
      ) {
        setError(text.changed);
        void refreshUsage();
      } else setError(copy.failed);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }
  const locked = submitting || processing || direct.locked || !direct.restored;
  const owned = hasPass && (!originalPass || usage.entitlementId === originalPass);
  const showDirect = canBuy || direct.locked;
  return (
    <ServiceShell fullWidthBody>
      <ServiceCover service={service} language={language} />
      <div className={serviceContentClassName + ' space-y-8 pb-10'}>
        <form
          className="grid min-w-0 gap-6 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
          onSubmit={(event) => {
            event.preventDefault();
            const source = (
              (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null
            )?.dataset.source;
            if (source === 'PAID' || source === 'TRIAL' || source === 'DIRECT')
              void execute(source);
          }}
        >
          <div className="min-w-0 space-y-4">
            <h2 className="text-xl font-bold">{text.use}</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">{copy.safety}</p>
            {schemaValid ? (
              <ServiceInput
                schema={service.inputSchema}
                values={values}
                onChange={setValues}
                disabled={locked}
              />
            ) : (
              <ServiceError message={copy.unavailable} />
            )}
            {error && <ServiceError message={error} />}
          </div>
          <div className="grid content-start gap-3 md:border-l md:border-border-subtle md:pl-6">
            {showDirect && (
              <ServicePurchaseCard
                language={language}
                plans={plans}
                plan={plan}
                onSelect={setSelectedPlan}
                direct={direct}
                disabled={submitting || processing || !schemaValid}
                signedIn={!!viewerId}
              />
            )}
            {!viewerId && !showDirect && (
              <Button type="button" onClick={() => openLoginDialog()}>
                {text.login}
              </Button>
            )}
            {viewerId && !direct.pending && (
              <>
                {owned && (
                  <Button
                    type="submit"
                    data-source="PAID"
                    disabled={locked || !schemaValid || availability.isError}
                    appearance={showDirect ? 'outline' : 'solid'}
                  >
                    {text.runPaid} · {text.owned(usage.paidRemaining)}
                  </Button>
                )}
                {hasTrial && (
                  <Button
                    type="submit"
                    data-source="TRIAL"
                    disabled={locked || !schemaValid || availability.isError}
                    appearance="outline"
                  >
                    {text.runFree} · {text.left(usage.trialRemaining)}
                  </Button>
                )}
                {!showDirect && !owned && !hasTrial && (
                  <p className="text-sm text-muted-foreground">{copy.unavailable}</p>
                )}
              </>
            )}
            {availability.isError && (
              <Button
                type="button"
                appearance="outline"
                onClick={() => void refreshUsage()}
              >
                {copy.retry}
              </Button>
            )}
            {run && (
              <div className="space-y-1 border-l-2 border-brand pl-3" aria-live="polite">
                <p className="text-sm font-semibold">{runLabel(run.status, language)}</p>
                <Link
                  to={
                    run.resultId
                      ? `/services/results/${run.resultId}`
                      : `/services/runs/${run.id}`
                  }
                  className="inline-flex items-center gap-1 text-sm text-brand-text"
                >
                  {run.resultId ? buyer.readResult : text.progress}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </form>
        {viewerId && (
          <ServiceRecentHistory
            serviceId={service.id}
            language={language}
            refreshKey={
              direct.pending
                ? `${direct.pending.requestId}:${direct.status?.runStatus}`
                : run
                  ? `${run.id}:${run.status}`
                  : undefined
            }
          />
        )}
      </div>
    </ServiceShell>
  );
}

export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
export default function ServiceDetail() {
  const { payload, viewerId } = useLoaderData<typeof loader>();
  const service = payload as ServiceDto;
  const [params] = useSearchParams();
  return (
    <ServiceDetailContent
      key={JSON.stringify([
        viewerId,
        service.id,
        service.versionId,
        params.get('entitlementId'),
      ])}
    />
  );
}
