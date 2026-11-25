import { useQuery } from '@tanstack/react-query';
import { LockKeyhole } from 'lucide-react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { DeliveryProgress } from '~/components/domain/paid-services/service-delivery-progress';
import { ServiceResultDocument } from '~/components/domain/paid-services/service-result';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { Button } from '~/components/ui/primitives/button';
import { useServiceDeliveryEvents } from '~/hooks/use-service-delivery-events';
import { buyerCopy } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, workspaceTerminal } from '~/lib/paid-services/delivery';
import type { ResultDto, RunDto, ServiceWorkspace } from '~/lib/paid-services/types';

export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'workspace');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };
type Detail = ServiceWorkspace & {
  run: RunDto;
  events: {
    revision: number;
    status: ServiceWorkspace['status'];
    message: string | null;
    createdAt: string;
  }[];
  usageMode: 'DIRECT' | 'PAID' | 'TRIAL';
  sellerName?: string | null;
};
function shouldObserve(work: Detail) {
  if (work.status === 'PUBLISHED')
    return !work.run.resultId && work.run.status !== 'SUCCEEDED';
  if (
    work.usageMode === 'DIRECT' &&
    (work.status === 'FAILED' || work.status === 'EXPIRED')
  )
    return work.refundStatus !== 'refunded';
  return !workspaceTerminal(work);
}
export default function ServiceWorkspacePage() {
  const { payload, viewerId, language } = useLoaderData<typeof loader>();
  const initial = payload as Detail,
    t = deliveryText(language),
    copy = serviceCopy(language);
  const path = 'service-workspaces/' + initial.id;
  const query = useQuery({
    queryKey: ['service-workspace', viewerId, initial.id],
    queryFn: ({ signal }) => serviceRequest<Detail>(path, { signal }),
    initialData: initial,
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state: { data } }) =>
      !data || shouldObserve(data) ? 5000 : false,
  });
  const work = query.data,
    run = work.run;
  useServiceDeliveryEvents(shouldObserve(work) ? path + '/events' : null, query.refetch);
  const result = useQuery({
    queryKey: ['workspace-result', viewerId, run.resultId],
    enabled: work.status === 'PUBLISHED' && !!run.resultId,
    queryFn: ({ signal }) =>
      serviceRequest<ResultDto>('service-results/' + run.resultId, { signal }),
    retry: false,
    gcTime: 0,
  });
  const name = serviceText(run.serviceTitle ?? {}, language) || copy.service;
  return (
    <ServiceShell>
      <article className="mx-auto w-full max-w-4xl space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-brand-text">
            <LockKeyhole className="size-4" aria-hidden />
            {t('workspace')}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {result.data?.title || run.resultTitle || name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t(run.source === 'TRIAL' ? 'trialResult' : 'paidResult')} ·{' '}
            <Link className="hover:underline" to={'/services/' + run.serviceId}>
              {name}
            </Link>
            {work.sellerName && ' · ' + work.sellerName}
          </p>
        </header>
        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_minmax(11rem,0.4fr)]">
          <section className="min-w-0">
            {query.isError && <ServiceError message={copy.failed} />}
            {work.status === 'PUBLISHED' ? (
              !run.resultId && !shouldObserve(work) ? (
                <p className="text-sm text-muted-foreground">{t('resultUnavailable')}</p>
              ) : result.data ? (
                <ServiceResultDocument
                  result={result.data}
                  onRefresh={() => void result.refetch()}
                />
              ) : result.isError ? (
                <>
                  <ServiceError message={copy.failed} />
                  <Button onClick={() => void result.refetch()} appearance="outline">
                    {copy.retry}
                  </Button>
                </>
              ) : (
                <p role="status">{copy.loading}</p>
              )
            ) : (
              <DeliveryProgress
                workspace={work}
                language={language}
                mode={work.usageMode}
                link={false}
              />
            )}
          </section>
          <aside className="grid gap-3 rounded-xl border border-border-subtle p-4">
            <h2 className="font-bold">{t('history')}</h2>
            <ol className="grid gap-3 text-sm">
              {work.events.map((event) => (
                <li key={event.revision}>
                  <strong className="block">{t(event.status)}</strong>
                  {event.message && (
                    <p className="wrap-anywhere whitespace-pre-line">{event.message}</p>
                  )}
                  <span className="text-xs text-muted-foreground">
                    <BuyerTime value={event.createdAt} language={language} precise />
                  </span>
                </li>
              ))}
            </ol>
            <dl className="grid gap-3 text-sm">
              {(
                [
                  ...(work.events.length
                    ? []
                    : ([
                        ['requested', work.firstDispatchedAt],
                        ['accepted', work.acceptedAt],
                        ['started', work.startedAt],
                        ['published', work.publishedAt],
                      ] as const)),
                  ['deadline', work.deadlineAt],
                ] as const
              ).map(
                ([label, time]) =>
                  time && (
                    <div key={label}>
                      <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                      <dd>
                        <BuyerTime value={time} language={language} precise />
                      </dd>
                    </div>
                  ),
              )}
            </dl>
            {work.refundStatus === 'refunded' && work.refundTxHash && (
              <div>
                <p className="text-xs text-muted-foreground">{t('refundReceipt')}</p>
                <code className="text-xs break-all select-all">{work.refundTxHash}</code>
              </div>
            )}
            {run.orderId && (
              <Link
                className="text-sm text-brand-text"
                to={'/outlet/purchases/services/' + run.orderId}
              >
                {buyerCopy(language).relatedOrder}
              </Link>
            )}
            <Button
              appearance="outline"
              nativeButton={false}
              render={
                <Link
                  to={'/services/' + run.serviceId}
                  state={workspaceTerminal(work) ? { restartFrom: run.id } : undefined}
                />
              }
            >
              {workspaceTerminal(work) ? t('again') : name}
            </Button>
          </aside>
        </div>
      </article>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
