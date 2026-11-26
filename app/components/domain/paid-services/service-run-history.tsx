import { ArrowRight, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { ActivityIcon, ServiceResultIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, runLocation } from '~/lib/paid-services/delivery';
import type { RunDto } from '~/lib/paid-services/types';

import { BuyerEmpty, BuyerTime, type ServicePage, useBuyerPages } from './buyer-history';
import { ServiceError, ServiceShell } from './service-ui';
import { serviceText } from './service-widget';
import { WorkspaceStatusBadge } from './workspace-status-badge';
import { WorkspaceThumbnail } from './workspace-thumbnail';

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

function WorkspaceHistoryRows({ runs, language }: { runs: RunDto[]; language: string }) {
  const buyer = buyerCopy(language);
  const t = deliveryText(language);
  const dates = useClientDateTime(language);
  const dayFormat = new Intl.DateTimeFormat(language, {
    dateStyle: 'long',
    timeZone: dates.timeZone,
  });
  const timeFormat = new Intl.DateTimeFormat(language, {
    timeStyle: 'short',
    timeZone: dates.timeZone,
  });
  const groups = new Map<string, RunDto[]>();
  for (const run of runs) {
    const day = dayFormat.format(new Date(run.createdAt));
    const items = groups.get(day);
    if (items) items.push(run);
    else groups.set(day, [run]);
  }
  const showTime = (value: string, groupDay: string) => {
    const date = new Date(value);
    return (
      <time dateTime={value} title={dates.format(value)}>
        {dayFormat.format(date) === groupDay
          ? timeFormat.format(date)
          : dates.format(value)}
      </time>
    );
  };
  if (!runs.length)
    return <p className="py-4 text-sm text-muted-foreground">{buyer.noServiceRuns}</p>;
  return [...groups].map(([day, items]) => (
    <section aria-label={day} key={day}>
      <h2 className="flex items-center gap-3 text-sm font-semibold text-muted-foreground after:h-px after:flex-1 after:bg-border-subtle">
        {day}
      </h2>
      <ul className="divide-y divide-border-subtle">
        {items.map((run) => {
          const work = run.workspace;
          const completed = work
            ? work.status === 'PUBLISHED'
            : run.status === 'SUCCEEDED';
          const service =
            serviceText(run.serviceTitle ?? {}, language) ||
            serviceCopy(language).service;
          const title = run.resultTitle || service;
          const byline = title === service ? run.sellerName : service;
          const requested = work ? work.firstDispatchedAt : run.createdAt;
          const finished = completed && (work?.publishedAt || run.finishedAt);
          const note = run.latestNote;
          const lastWork = note?.createdAt || (!completed && work?.progressUpdatedAt);
          return (
            <li key={run.id}>
              <Link
                to={runLocation(run)}
                className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)_0.875rem] items-start gap-2.5 rounded-md py-4 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-brand-ring sm:grid-cols-[7rem_minmax(0,1fr)_1rem] sm:items-center sm:gap-5"
              >
                <WorkspaceThumbnail
                  thumbnail={run.thumbnail}
                  className="size-16 sm:h-[4.75rem] sm:w-28"
                />
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <WorkspaceStatusBadge
                      run={run}
                      status={work?.status}
                      language={language}
                    />
                    <span>
                      {byline && `${byline} · `}
                      {run.source === 'TRIAL' ? buyer.trial : buyer.paid}
                    </span>
                  </div>
                  <strong className="line-clamp-2 text-base font-semibold wrap-anywhere sm:text-lg">
                    {title}
                  </strong>
                  {completed && run.resultId && run.previewText && (
                    <p className="line-clamp-2 text-sm wrap-anywhere text-muted-foreground">
                      {run.previewText}
                    </p>
                  )}
                  {note && (
                    <p className="line-clamp-2 text-sm wrap-anywhere text-muted-foreground">
                      {completed && buyer.lastWork + ' · '}
                      {note.message}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <span>
                      {requested ? t('requested') : buyer.queued}{' '}
                      {showTime(requested || run.createdAt, day)}
                    </span>
                    {finished && (
                      <span>
                        {t('published')} {showTime(finished, day)}
                      </span>
                    )}
                    {lastWork && lastWork !== finished && lastWork !== requested && (
                      <span>
                        {buyer.lastWork} {showTime(lastWork, day)}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight
                  className="size-4 self-center text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  ));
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
    language: string;
    items: RunDto[] | null;
  }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    serviceRequest<ServicePage<RunDto>>('service-runs', {
      locale: language,
      query: new URLSearchParams({ serviceId, limit: '5' }),
      signal: controller.signal,
    })
      .then((page) => {
        if (!controller.signal.aborted)
          setResponse({ serviceId, language, items: page.items });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse({ serviceId, language, items: null });
      });
    return () => controller.abort();
  }, [serviceId, language, refreshKey, attempt]);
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
      {response?.serviceId !== serviceId || response.language !== language ? (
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
  const list = useBuyerPages('service-runs', initial, { language, serviceId });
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
      ) : null}
      {!serviceId && !list.items.length ? (
        <BuyerEmpty
          icon={ServiceResultIcon}
          message={buyer.noRuns}
          linkLabel={buyer.browse}
        />
      ) : (
        <WorkspaceHistoryRows runs={list.items} language={language} />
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
