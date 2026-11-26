import { useQuery } from '@tanstack/react-query';
import { ArrowDown } from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  type LoaderFunctionArgs,
  useLoaderData,
  useLocation,
  useSearchParams,
} from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { DeliveryProgress } from '~/components/domain/paid-services/service-delivery-progress';
import styles from '~/components/domain/paid-services/service-detail.module.css';
import { ServiceInput } from '~/components/domain/paid-services/service-input';
import { ServiceIntroduction } from '~/components/domain/paid-services/service-introduction';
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
import {
  serviceCheckoutId,
  ServiceUseCard,
  type ServiceUseMode,
} from '~/components/domain/paid-services/service-use-card';
import { PostTranslationNotice } from '~/components/domain/post/post-item/components/post-translation-notice';
import { Avatar } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { useServiceDeliveryEvents } from '~/hooks/use-service-delivery-events';
import { useDirectServiceRun } from '~/hooks/use-web3/use-direct-service-run';
import { terminalServiceRunStatuses } from '~/lib/paid-services/buyer';
import { ServiceApiError, serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import { buildServiceInput, serviceInputFields } from '~/lib/paid-services/input';
import { getServiceContent } from '~/lib/paid-services/localization';
import type { RunDto, ServiceDto } from '~/lib/paid-services/types';
import { scrollToInstantNoRaf } from '~/lib/scroll';
import { openLoginDialog } from '~/stores/use-login-dialog-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'detail');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

function ServiceCover({
  service,
  title,
  description,
  translationNotice,
}: {
  service: ServiceDto;
  title: string;
  description: string;
  translationNotice?: ReactNode;
}) {
  return (
    <header
      className={
        serviceFullWidthClassName +
        ' ' +
        styles.coverContainer +
        ' bg-surface-tinted text-foreground'
      }
    >
      <div
        className={serviceContentClassName + ' ' + styles.cover}
        data-image={Boolean(service.thumbnail)}
      >
        {service.sellerName && (
          <p
            className={
              styles.seller +
              ' flex items-center gap-2 text-sm font-semibold text-foreground/80'
            }
          >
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
        <h1
          className={
            styles.title + ' leading-tight font-bold tracking-tight wrap-anywhere'
          }
        >
          {title}
        </h1>
        <div className={styles.summary + ' space-y-2'}>
          <p className="max-w-prose leading-relaxed wrap-anywhere whitespace-pre-line text-foreground/75">
            {description}
          </p>
          {translationNotice}
        </div>
        <ServiceThumbnailImage
          thumbnail={service.thumbnail}
          alt={title}
          className={
            styles.thumbnail +
            ' aspect-video w-full rounded-xl border border-border object-cover shadow-lg'
          }
        />
      </div>
    </header>
  );
}

type ServiceRunMarker = Pick<RunDto, 'id' | 'source'>;

function storeRunMarker(
  key: string,
  marker: ServiceRunMarker | null,
  expectedId?: string,
) {
  try {
    if (marker) sessionStorage.setItem(key, JSON.stringify(marker));
    else if (
      expectedId &&
      JSON.parse(sessionStorage.getItem(key) ?? 'null')?.id === expectedId
    )
      sessionStorage.removeItem(key);
  } catch {
    /* The run remains accessible in buyer history. */
  }
}

function runPublished(run: RunDto) {
  return run.status === 'SUCCEEDED' || run.workspace?.status === 'PUBLISHED';
}

function ServiceDetailContent() {
  const { payload, viewerId, features, language } = useLoaderData<typeof loader>();
  const service = payload as ServiceDto;
  const copy = serviceCopy(language);
  const text = serviceDetailCopy(language);
  const [params] = useSearchParams();
  const originalPass = params.get('entitlementId');
  const restartFrom: unknown = useLocation().state?.restartFrom;
  const [originalForLanguage, setOriginalForLanguage] = useState<string | null>(null);
  const showOriginal = originalForLanguage === language;
  const content = getServiceContent(service, language, showOriginal);
  const [selectedMode, setSelectedMode] = useState<ServiceUseMode | null>(
    originalPass ? 'PAID' : null,
  );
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
  const markerKey = 'service-work:' + viewerId + ':' + service.versionId;
  const [restoredRun, setRestoredRun] = useState<ServiceRunMarker | null>(null);
  const [trackedRun, setTrackedRun] = useState<RunDto | null>(null);
  const submittingRef = useRef(false);
  const operation = useRef<{ fingerprint: string; key: string } | null>(null);
  const availability = useQuery({
    queryKey: ['service-usage', viewerId, service.id, service.versionId, originalPass],
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({ versionId: service.versionId, view: 'card' });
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
  const { data: refreshedStats, refetch: refreshDeliveryStats } = useQuery({
    queryKey: ['service-delivery-stats', viewerId, service.id, service.versionId],
    queryFn: async ({ signal }) => {
      const response = await serviceRequest<ServiceDto>(`services/${service.id}`, {
        query: new URLSearchParams({ versionId: service.versionId }),
        signal,
      });
      return response.deliveryStats ?? null;
    },
    enabled: false,
    gcTime: 0,
    retry: false,
  });
  const deliveryStats = refreshedStats ?? service.deliveryStats;
  const usage = availability.data;
  const hasTrial = Boolean(
    !originalPass && trialEnabled && usage && usage.trialRemaining > 0,
  );
  const hasPass = Boolean(usage?.entitlementId);
  useEffect(() => {
    if (!viewerId) return;
    try {
      const mark = JSON.parse(sessionStorage.getItem(markerKey) ?? 'null');
      if (
        mark &&
        /^[A-Za-z0-9_-]{1,64}$/.test(mark.id) &&
        ['TRIAL', 'PAID'].includes(mark.source)
      ) {
        setRestoredRun(mark);
      }
    } catch {
      /* Tracking is also available in buyer history. */
    }
  }, [markerKey, viewerId]);
  const trackRun = useCallback(
    (run: RunDto | null, previousId?: string) => {
      setTrackedRun(run);
      setRestoredRun(null);
      storeRunMarker(
        markerKey,
        run && !runPublished(run) ? { id: run.id, source: run.source } : null,
        previousId ?? run?.id,
      );
    },
    [markerKey],
  );
  const runId = trackedRun?.id ?? restoredRun?.id;
  const tracking = useQuery({
    queryKey: ['service-detail-run', viewerId, runId],
    queryFn: ({ signal }) => serviceRequest<RunDto>(`service-runs/${runId}`, { signal }),
    enabled: !!runId,
    initialData: trackedRun ?? undefined,
    gcTime: 0,
    staleTime: restoredRun ? 0 : 3000,
    retry: false,
    refetchInterval: ({ state }) =>
      state.data && terminalServiceRunStatuses.has(state.data.status) ? false : 4000,
  });
  const run = trackedRun && (tracking.data ?? trackedRun);
  const restoringWork = !!restoredRun && !tracking.isError;
  useEffect(() => {
    if (!restoredRun || !tracking.isFetchedAfterMount) return;
    if (tracking.isSuccess) {
      setRestoredRun(null);
      if (runPublished(tracking.data)) storeRunMarker(markerKey, null, restoredRun.id);
      // Keep an in-progress run visible for this visit, even when it later completes.
      else setTrackedRun(tracking.data);
    } else if (
      tracking.error instanceof ServiceApiError &&
      [403, 404].includes(tracking.error.status)
    ) {
      trackRun(null, restoredRun.id);
    }
  }, [
    markerKey,
    restoredRun,
    trackRun,
    tracking.data,
    tracking.error,
    tracking.isFetchedAfterMount,
    tracking.isSuccess,
  ]);

  const publishedId = run && runPublished(run) ? run.id : undefined;
  useEffect(() => {
    if (publishedId) storeRunMarker(markerKey, null, publishedId);
  }, [markerKey, publishedId]);

  useServiceDeliveryEvents(
    run?.workspace && !terminalServiceRunStatuses.has(run.status)
      ? 'service-workspaces/' + run.id + '/events'
      : null,
    tracking.refetch,
  );
  const processing = Boolean(run && !terminalServiceRunStatuses.has(run.status));
  const terminalId = run && !processing ? run.id : null;
  const { newRun, finished, status: directStatus } = direct;
  const publishedPaidWorkspaceId =
    direct.funded && directStatus?.workspace?.status === 'PUBLISHED'
      ? directStatus.workspace.id
      : run?.source === 'PAID' && run.workspace?.status === 'PUBLISHED'
        ? run.workspace.id
        : undefined;
  useEffect(() => {
    // The delivery aggregate is updated when a paid workspace is published.
    if (publishedPaidWorkspaceId) void refreshDeliveryStats();
  }, [publishedPaidWorkspaceId, refreshDeliveryStats]);

  useEffect(() => {
    if (!restartFrom) return;
    if (terminalId === restartFrom) trackRun(null, terminalId);
    else if (directStatus?.runId === restartFrom && finished) newRun();
    else return;
    setSelectedMode(null);
  }, [restartFrom, terminalId, trackRun, directStatus?.runId, finished, newRun]);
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

  async function execute(selected: ServiceUseMode) {
    if (!viewerId) {
      openLoginDialog();
      return;
    }
    if (
      submittingRef.current ||
      processing ||
      restoringWork ||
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
      trackRun(created);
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
  const locked =
    submitting || processing || restoringWork || direct.locked || !direct.restored;
  const owned = hasPass && (!originalPass || usage.entitlementId === originalPass);
  const recoveringWork = tracking.isError ? restoredRun : null;
  const mode = direct.pending
    ? 'DIRECT'
    : (run?.source ?? recoveringWork?.source ?? selectedMode);
  const inProgress = direct.locked || submitting || !!run || !!recoveringWork;
  const hasSeenUnfunded = useRef(false);
  const [showPaidStep, setShowPaidStep] = useState(false);
  useLayoutEffect(() => {
    if (!direct.locked || !direct.restored) {
      hasSeenUnfunded.current = false;
      setShowPaidStep(false);
      return;
    }
    if (!direct.funded) {
      hasSeenUnfunded.current = true;
      return;
    }
    if (!hasSeenUnfunded.current) return;
    hasSeenUnfunded.current = false;
    setShowPaidStep(true);
    const timer = setTimeout(() => setShowPaidStep(false), 450);
    return () => clearTimeout(timer);
  }, [direct.locked, direct.funded, direct.restored]);
  const showPayment = direct.locked && (!direct.funded || showPaidStep);
  const stage = inProgress ? (showPayment ? 3 : 4) : null;
  const introduction = service.introduction;
  function chooseMode(next: ServiceUseMode | null) {
    if (locked) return;
    setError('');
    direct.clearError();
    setSelectedMode(next);
  }
  return (
    <ServiceShell fullWidthBody compactHeader>
      <ServiceCover
        service={service}
        title={content.title}
        description={content.description}
        translationNotice={
          content.hasTranslation && (
            <PostTranslationNotice
              sourceLanguage={content.sourceLocale}
              showOriginal={showOriginal}
              onToggle={() => setOriginalForLanguage(showOriginal ? null : language)}
            />
          )
        }
      />
      <div
        className={serviceContentClassName + ' ' + styles.container + ' space-y-8 pb-10'}
      >
        <div className={styles.layout}>
          {introduction && introduction.structure.blocks.length > 0 && (
            <section className={styles.intro} aria-label={text.introduction}>
              <div className="mb-8 flex items-center justify-between gap-3 border-b border-border pb-3">
                <h2 className="text-lg font-bold">{text.introduction}</h2>
                <a
                  className={
                    styles.jump +
                    ' inline-flex items-center gap-1 py-1 text-sm font-semibold text-brand-text'
                  }
                  href={'#' + serviceCheckoutId}
                >
                  {text.jump}
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </div>
              <ServiceIntroduction
                introduction={introduction}
                language={language}
                showOriginal={showOriginal}
                collapsible
              />
            </section>
          )}
          <ServiceUseCard
            language={language}
            plan={plan}
            deliverables={content.deliverables}
            canBuy={Boolean(canBuy)}
            trialRemaining={hasTrial ? (usage?.trialRemaining ?? 0) : 0}
            passRemaining={owned ? usage?.paidRemaining : undefined}
            signedIn={!!viewerId}
            disabled={!schemaValid || locked}
            usageError={availability.isError}
            onRefresh={() => void refreshUsage()}
            mode={mode}
            progress={stage}
            stats={deliveryStats}
            deliveryDeadlineSeconds={service.deliveryDeadlineSeconds}
            refundPolicy={content.postCompletionRefundPolicy}
            onChoose={chooseMode}
          >
            <form
              className="grid min-w-0 gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (mode && !inProgress) void execute(mode);
              }}
            >
              {!inProgress &&
                (schemaValid ? (
                  <ServiceInput
                    schema={service.inputSchema}
                    translations={content.inputFields}
                    values={values}
                    onChange={setValues}
                    disabled={locked}
                  />
                ) : (
                  <ServiceError message={copy.unavailable} />
                ))}
              {error && <ServiceError message={error} />}
              {mode === 'DIRECT' && (
                <div
                  className={
                    inProgress ? undefined : 'border-t border-border-subtle pt-4'
                  }
                >
                  <ServicePurchaseCard
                    language={language}
                    plans={plans}
                    plan={plan}
                    onSelect={setSelectedPlan}
                    direct={direct}
                    stats={deliveryStats}
                    showPayment={showPayment}
                    disabled={submitting || processing || !schemaValid || !canBuy}
                    signedIn={!!viewerId}
                    onNewRun={() => {
                      direct.newRun();
                      setSelectedMode(null);
                    }}
                  />
                </div>
              )}
              {mode && mode !== 'DIRECT' && !inProgress && (
                <div className="grid gap-3 border-t border-border-subtle pt-4">
                  {(mode === 'TRIAL' ? !hasTrial : !owned) && (
                    <p role="status" className="text-sm text-muted-foreground">
                      {text.changed}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    disabled={
                      locked ||
                      !schemaValid ||
                      availability.isError ||
                      (mode === 'TRIAL' ? !hasTrial : !owned)
                    }
                  >
                    {mode === 'TRIAL' ? text.runFree : text.runPaid}
                  </Button>
                  {availability.isError && (
                    <Button
                      type="button"
                      appearance="outline"
                      onClick={() => void refreshUsage()}
                    >
                      {copy.retry}
                    </Button>
                  )}
                </div>
              )}
              {mode && mode !== 'DIRECT' && stage === 4 && (
                <DeliveryProgress
                  language={language}
                  mode={run?.source ?? mode}
                  workspace={run?.workspace}
                  runStatus={run?.status}
                  runId={runId}
                  resultId={run?.resultId}
                  stats={deliveryStats}
                  onAgain={
                    terminalId
                      ? () => {
                          trackRun(null, terminalId);
                          setSelectedMode(null);
                        }
                      : undefined
                  }
                >
                  {tracking.isError && (
                    <Button
                      type="button"
                      appearance="outline"
                      onClick={() => void tracking.refetch()}
                    >
                      {copy.retry}
                    </Button>
                  )}
                </DeliveryProgress>
              )}
            </form>
          </ServiceUseCard>
        </div>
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
  const { pathname } = useLocation();
  const scrollRoot = useRootScrollStore((state) => state.rootEl);
  useLayoutEffect(() => {
    if (scrollRoot && window.location.hash !== `#${serviceCheckoutId}`)
      scrollToInstantNoRaf(scrollRoot, 0);
  }, [scrollRoot, pathname]);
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
