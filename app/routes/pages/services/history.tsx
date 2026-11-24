import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, useLoaderData } from 'react-router';

import { servicePageLoader } from '~/.server/services/paid-services/page-loaders.server';
import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import {
  BuyerEmpty,
  BuyerTime,
  type ServicePage,
  useBuyerPages,
} from '~/components/domain/paid-services/buyer-history';
import { FilteredServiceHistory } from '~/components/domain/paid-services/service-run-history';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { ActivityIcon, ServiceResultIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, runLocation } from '~/lib/paid-services/delivery';
import type { ResultDto, RunDto } from '~/lib/paid-services/types';
export const loader = (args: LoaderFunctionArgs) => servicePageLoader(args, 'history');
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

function HistoryList({
  initial,
  language,
}: {
  initial: ServicePage<ResultDto>;
  language: string;
}) {
  const copy = serviceCopy(language);
  const buyer = buyerCopy(language);
  const list = useBuyerPages('service-results', initial);
  const [runs, setRuns] = useState<RunDto[]>([]);
  const [runsUnavailable, setRunsUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void serviceRequest<ServicePage<RunDto>>('service-runs', {
      signal: controller.signal,
    })
      .then((next) => {
        setRuns(next.items.filter((run) => !run.resultId));
        setRunsUnavailable(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRunsUnavailable(true);
      });
    return () => controller.abort();
  }, [attempt]);
  return (
    <ServiceShell title={buyer.history}>
      <p className="text-sm text-muted-foreground">{buyer.historyIntro}</p>
      {runsUnavailable && (
        <div className="space-y-2">
          <ServiceError message={copy.failed} />
          <Button appearance="outline" onClick={() => setAttempt((n) => n + 1)}>
            {copy.retry}
          </Button>
        </div>
      )}
      {runs.length > 0 && (
        <section aria-label={buyer.recentRuns} className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {buyer.recentRuns}
          </h2>
          {runs.map((run) => (
            <Link
              key={run.id}
              to={runLocation(run)}
              className="hover:bg-surface-hover flex items-center gap-3 rounded-xl border border-border-subtle bg-surface p-4"
            >
              <ActivityIcon
                className="size-5 shrink-0 text-brand-text"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <strong className="line-clamp-1">
                  {serviceText(run.serviceTitle ?? {}, language) || copy.service}
                </strong>
                <span className="text-xs text-muted-foreground">
                  {run.workspace
                    ? deliveryText(language)(run.workspace.status)
                    : runLabel(run.status, language)}{' '}
                  · {run.source === 'TRIAL' ? buyer.trial : buyer.paid}
                </span>
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          ))}
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{buyer.library}</h2>
        {!list.items.length && (
          <BuyerEmpty
            icon={ServiceResultIcon}
            message={buyer.noResults}
            linkLabel={buyer.browse}
          />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {list.items.map((result) => (
            <Link
              key={result.id}
              to={
                result.workspaceId
                  ? `/services/workspaces/${result.workspaceId}`
                  : `/services/results/${result.id}`
              }
              className="hover:bg-surface-hover flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-border-subtle bg-surface p-5"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-brand-text">
                <ServiceResultIcon className="size-4" aria-hidden="true" />
                {result.source === 'TRIAL' ? buyer.trial : copy.results}
              </span>
              <h3 className="line-clamp-2 font-semibold">
                {result.title || copy.results}
              </h3>
              <p className="line-clamp-1 text-sm text-muted-foreground">
                {serviceText(result.serviceTitle ?? {}, language) || copy.service}
              </p>
              <span className="mt-auto flex w-full items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-muted-foreground">
                <BuyerTime value={result.createdAt} language={language} />
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>
      {list.error && <ServiceError message={copy.failed} />}
      {list.cursor && (
        <Button
          appearance="outline"
          disabled={list.loading}
          onClick={() => void list.more()}
        >
          {list.loading ? copy.loading : buyer.more}
        </Button>
      )}
    </ServiceShell>
  );
}
export default function ServiceHistory() {
  const data = useLoaderData<typeof loader>();
  if (data.historyServiceId)
    return (
      <FilteredServiceHistory
        key={`${data.viewerId}:${data.historyServiceId}`}
        initial={data.payload as ServicePage<RunDto>}
        language={data.language}
        serviceId={data.historyServiceId}
      />
    );
  return (
    <HistoryList
      key={data.viewerId}
      language={data.language}
      initial={data.payload as ServicePage<ResultDto>}
    />
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
