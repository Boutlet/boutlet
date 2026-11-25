import { ArrowRight, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { ActivityIcon, ServiceResultIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, runLocation } from '~/lib/paid-services/delivery';
import type { RunDto } from '~/lib/paid-services/types';

import { BuyerEmpty, BuyerTime, type ServicePage, useBuyerPages } from './buyer-history';
import { ServiceError, ServiceShell } from './service-ui';
import { serviceText } from './service-widget';

function ServiceRunRows({ runs, language }: { runs: RunDto[]; language: string }) {
  const buyer = buyerCopy(language);
  if (!runs.length)
    return <p className="py-4 text-sm text-muted-foreground">{buyer.noServiceRuns}</p>;
  return (
    <ul className="divide-y divide-border-subtle border-y border-border-subtle">
      {runs.map((run) => {
        const Icon = run.resultId ? ServiceResultIcon : ActivityIcon;
        const title =
          run.resultTitle ||
          serviceText(run.serviceTitle ?? {}, language) ||
          serviceCopy(language).service;
        return (
          <li key={run.id}>
            <Link
              to={runLocation(run)}
              className="flex min-w-0 items-center gap-3 rounded-md py-3 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-brand-ring"
            >
              <span className="rounded-md bg-muted p-2 text-muted-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-semibold wrap-anywhere">
                  {title}
                </strong>
                <span className="text-xs text-muted-foreground">
                  <BuyerTime value={run.createdAt} language={language} precise /> ·{' '}
                  {run.source === 'TRIAL' ? buyer.trial : buyer.paid}
                </span>
              </span>
              <span className="max-w-24 shrink-0 text-right text-xs text-muted-foreground sm:max-w-none">
                {run.workspace
                  ? deliveryText(language)(run.workspace.status)
                  : runLabel(run.status, language)}
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ServiceRecentHistory({
  serviceId,
  language,
  refreshKey,
}: {
  serviceId: string;
  language: string;
  refreshKey?: string | number;
}) {
  const buyer = buyerCopy(language);
  const copy = serviceCopy(language);
  const [response, setResponse] = useState<{
    serviceId: string;
    items: RunDto[] | null;
  }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    serviceRequest<ServicePage<RunDto>>('service-runs', {
      query: new URLSearchParams({ serviceId, limit: '3' }),
      signal: controller.signal,
    })
      .then((page) => {
        if (!controller.signal.aborted) setResponse({ serviceId, items: page.items });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse({ serviceId, items: null });
      });
    return () => controller.abort();
  }, [serviceId, refreshKey, attempt]);
  return (
    <section aria-label={buyer.recentHistory} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{buyer.recentHistory}</h2>
        <Link
          to={`/services/results?${new URLSearchParams({ serviceId })}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-text"
        >
          {buyer.viewAll} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {response?.serviceId !== serviceId ? (
        <p role="status" className="text-sm text-muted-foreground">
          {copy.loading}
        </p>
      ) : response.items ? (
        <ServiceRunRows runs={response.items} language={language} />
      ) : (
        <div className="space-y-2">
          <ServiceError message={copy.failed} />
          <Button appearance="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
            {copy.retry}
          </Button>
        </div>
      )}
    </section>
  );
}

export function FilteredServiceHistory({
  initial,
  language,
  serviceId,
}: {
  initial: ServicePage<RunDto>;
  language: string;
  serviceId?: string;
}) {
  const list = useBuyerPages('service-runs', initial, serviceId);
  const buyer = buyerCopy(language);
  const copy = serviceCopy(language);
  const serviceName = serviceText(list.items[0]?.serviceTitle ?? {}, language);
  return (
    <ServiceShell title={buyer.history}>
      {serviceId ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{serviceName || buyer.serviceHistory}</h2>
          <Link to="/services/results" className="text-sm font-medium text-brand-text">
            {buyer.allServices}
          </Link>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{buyer.historyIntro}</p>
      )}
      {!serviceId && !list.items.length ? (
        <BuyerEmpty
          icon={ServiceResultIcon}
          message={buyer.noRuns}
          linkLabel={buyer.browse}
        />
      ) : (
        <ServiceRunRows runs={list.items} language={language} />
      )}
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
