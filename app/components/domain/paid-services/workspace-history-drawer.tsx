import { useInfiniteQuery } from '@tanstack/react-query';

import { WorkHistoryIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import { useMobileQuery } from '~/hooks/use-media-query';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, workspaceWorkDuration } from '~/lib/paid-services/delivery';
import type { WorkspaceDetail, WorkspaceEvent } from '~/lib/paid-services/workspace';

import { BuyerTime } from './buyer-history';

type EventPage = { items: WorkspaceEvent[]; cursor: string | null };

function EarlierEvents({
  work,
  viewerId,
  language,
}: {
  work: WorkspaceDetail;
  viewerId: string;
  language: string;
}) {
  const t = deliveryText(language);
  const query = useInfiniteQuery({
    queryKey: ['workspace-history', viewerId, work.runId, work.eventsCursor],
    queryFn: ({ pageParam, signal }) =>
      serviceRequest<EventPage>('service-workspaces/' + work.runId + '/history', {
        query: new URLSearchParams({ cursor: String(pageParam) }),
        signal,
      }),
    enabled: false,
    initialPageParam: work.eventsCursor,
    getNextPageParam: (page) => page.cursor,
    gcTime: 0,
    retry: false,
  });
  return (
    <>
      {query.data?.pages.map((page) => (
        <EventList
          key={page.items[0]?.revision}
          events={page.items}
          language={language}
        />
      ))}
      {query.isError && (
        <p role="alert" className="text-sm text-danger">
          {serviceCopy(language).failed}
        </p>
      )}
      {(!query.data || query.hasNextPage) && (
        <Button
          appearance="outline"
          size="sm"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {t('earlierHistory')}
        </Button>
      )}
    </>
  );
}

function EventList({ events, language }: { events: WorkspaceEvent[]; language: string }) {
  const t = deliveryText(language);
  return (
    <ol className="border-l border-border-subtle pl-4">
      {events.map((event) => (
        <li className="relative pb-4 last:pb-1" key={event.revision}>
          <span
            aria-hidden
            className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-border-strong"
          />
          <strong className="block font-semibold">{t(event.status)}</strong>
          {event.message && (
            <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">
              {event.message}
            </p>
          )}
          <span className="text-xs text-muted-foreground">
            <BuyerTime value={event.createdAt} language={language} precise />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function WorkspaceHistoryDrawer({
  work,
  title,
  viewerId,
  language,
}: {
  work: WorkspaceDetail;
  title: string;
  viewerId: string;
  language: string;
}) {
  const mobile = useMobileQuery();
  const t = deliveryText(language);
  const duration = workspaceWorkDuration(work, language);
  const events = [...work.events].reverse();
  return (
    <Drawer swipeDirection={mobile ? 'down' : 'right'}>
      <DrawerTrigger appearance="outline" tone="neutral" size="sm">
        <WorkHistoryIcon className="size-4" aria-hidden />
        {t('history')}
      </DrawerTrigger>
      <DrawerPanel showGrip={mobile} className="t:data-[swipe-direction=right]:max-w-md">
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('history')}</DrawerTitle>
            <DrawerDescription>{title}</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="space-y-4">
            {events.length > 0 ? (
              <EventList events={events} language={language} />
            ) : (
              <dl className="space-y-2">
                {(
                  [
                    ['published', work.publishedAt],
                    ['started', work.startedAt],
                    ['accepted', work.acceptedAt],
                    ['requested', work.firstDispatchedAt],
                  ] as const
                ).map(
                  ([label, stamp]) =>
                    stamp && (
                      <div key={label}>
                        <dt>{t(label)}</dt>
                        <dd className="text-xs text-muted-foreground">
                          <BuyerTime value={stamp} language={language} precise />
                        </dd>
                      </div>
                    ),
                )}
              </dl>
            )}
            {work.eventsCursor && (
              <EarlierEvents work={work} viewerId={viewerId} language={language} />
            )}
            <dl className="space-y-2 border-t border-border-subtle pt-4">
              {duration !== null && (
                <div>
                  <dt className="text-xs text-muted-foreground">{t('workDuration')}</dt>
                  <dd>{duration}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-muted-foreground">
                  {t('scheduledDeadline')}
                </dt>
                <dd>
                  <BuyerTime value={work.deadlineAt} language={language} precise />
                </dd>
              </div>
              {work.refundStatus === 'refunded' && work.refundTxHash && (
                <div>
                  <dt className="text-xs text-muted-foreground">{t('refundReceipt')}</dt>
                  <dd className="break-all select-all">{work.refundTxHash}</dd>
                </div>
              )}
            </dl>
          </DrawerBody>
        </DrawerContent>
      </DrawerPanel>
    </Drawer>
  );
}
