import {
  type InfiniteData,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import { NotificationItem } from '~/components/domain/notifications/notification-item';
import { NotificationIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { toast } from '~/components/ui/primitives/toast';
import { getListSession } from '~/lib/lists/list-session';
import { groupNotificationsByDate } from '~/lib/notifications/notification-date-groups';
import {
  fetchNotificationPage,
  fetchNotificationUnreadCount,
  readNotifications,
} from '~/lib/notifications/notifications.api';
import {
  type NotificationDictionary,
  type NotificationPage,
  type NotificationReadObservation,
  type NotificationReadSnapshot,
  notificationsKey,
  notificationUnreadCountKey,
} from '~/lib/notifications/notifications.types';
import {
  applyNotificationReads,
  notificationActivityAt,
  notificationItems,
  notificationObservation,
} from '~/lib/notifications/notifications-cache';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { useNotificationCalendar } from '../use-notification-calendar';
import { useNotificationReader } from '../use-notification-reader';

export function NotificationList({
  viewerId,
  initialPage,
  language,
  t,
  settings,
  settingsButton,
}: {
  viewerId: string;
  initialPage: NotificationPage | null;
  language: string;
  t: NotificationDictionary;
  settings?: ReactNode;
  settingsButton?: ReactNode;
}) {
  const shell = useNativeShell();
  const client = useQueryClient();
  const queryKey = useMemo(() => notificationsKey(viewerId), [viewerId]);
  const rootEl = useRootScrollStore((state) => state.rootEl);
  const [busy, setBusy] = useState(false);
  // Preserve the unread highlight during this visit, as in V1. Bulk read clears it.
  const [highlighted, setHighlighted] = useState(
    () =>
      new Set(
        initialPage?.items
          .filter((item) => item.status === 'UNREAD')
          .map((item) => item.id),
      ),
  );
  const requests = useRef(new Set<AbortController>());
  const mounted = useRef(true);
  const readingAll = useRef(false);
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => fetchNotificationPage(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.cursor ?? undefined,
    initialData: initialPage ? { pages: [initialPage], pageParams: [null] } : undefined,
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: true,
  });
  const items = useMemo(() => notificationItems(query.data?.pages ?? []), [query.data]);
  const { now, timeZone } = useNotificationCalendar(initialPage?.snapshotAsOf);
  const groups = useMemo(
    () => groupNotificationsByDate(items, now, timeZone),
    [items, now, timeZone],
  );
  const unreadObservations = useMemo(
    () => items.filter((item) => item.status === 'UNREAD').map(notificationObservation),
    [items],
  );
  const unreadIds = useMemo(
    () => unreadObservations.map((item) => item.id),
    [unreadObservations],
  );
  const unreadCount = query.data?.pages[0]?.unreadCount ?? unreadIds.length;
  useEffect(() => {
    setHighlighted((previous) => {
      const additions = unreadIds.filter((id) => !previous.has(id));
      return additions.length ? new Set([...previous, ...additions]) : previous;
    });
  }, [unreadIds]);
  useEffect(() => {
    mounted.current = true;
    const currentRequests = requests.current;
    return () => {
      mounted.current = false;
      currentRequests.forEach((request) => request.abort());
    };
  }, []);
  const isCurrent = useCallback(
    () => mounted.current && getListSession(client).session?.viewerId === viewerId,
    [client, viewerId],
  );
  const markRead = useCallback(
    async (ids: NotificationReadObservation[] | 'all') => {
      if (!isCurrent() || readingAll.current)
        throw new Error('Notification session changed');
      const beforeRequest = client.getQueryData<InfiniteData<NotificationPage>>(queryKey);
      // Use the server's observation time, including any SSE snapshots already received.
      const snapshot: NotificationReadSnapshot =
        ids === 'all'
          ? {
              before:
                beforeRequest?.pages[0]?.snapshotAsOf ??
                notificationItems(beforeRequest?.pages ?? [])
                  .map(notificationActivityAt)
                  .sort()
                  .at(-1) ??
                '1970-01-01T00:00:00.000Z',
            }
          : { observations: ids };
      const expectedRevision = beforeRequest?.pages[0]?.realtimeRevision ?? 0;
      const controller = new AbortController();
      requests.current.add(controller);
      const generation = getListSession(client).generation;
      const current = () =>
        isCurrent() &&
        generation === getListSession(client).generation &&
        !controller.signal.aborted;
      if (ids === 'all') {
        readingAll.current = true;
        setBusy(true);
      }
      try {
        await client.cancelQueries({ queryKey });
        const result = await readNotifications(snapshot, controller.signal);
        if (!current()) return;
        client.setQueryData<InfiniteData<NotificationPage>>(queryKey, (data) =>
          applyNotificationReads(data, snapshot, {
            ...result,
            expectedRevision,
          }),
        );
        const updated = client.getQueryData<InfiniteData<NotificationPage>>(queryKey);
        const countIsCurrent =
          (updated?.pages[0]?.realtimeRevision ?? 0) === expectedRevision &&
          (!result.snapshotAsOf ||
            !updated?.pages[0]?.snapshotAsOf ||
            Date.parse(result.snapshotAsOf) >= Date.parse(updated.pages[0].snapshotAsOf));
        if (countIsCurrent && result.unreadCount !== undefined) {
          void client.cancelQueries({
            queryKey: notificationUnreadCountKey(viewerId),
          });
          client.setQueryData(notificationUnreadCountKey(viewerId), result.unreadCount);
        } else {
          void client.invalidateQueries({ queryKey });
          void client.invalidateQueries({
            queryKey: notificationUnreadCountKey(viewerId),
          });
          void client
            .fetchQuery({
              queryKey: notificationUnreadCountKey(viewerId),
              queryFn: ({ signal }) => fetchNotificationUnreadCount(signal),
            })
            .catch(() => {});
        }
        if (ids === 'all') {
          setHighlighted(
            new Set(
              notificationItems(updated?.pages ?? [])
                .filter((item) => item.status === 'UNREAD')
                .map((item) => item.id),
            ),
          );
          toast.add({ title: t.page.allRead, tone: 'success' });
        }
      } catch (error) {
        if (current())
          toast.add({
            id: 'notifications-read-error',
            title: t.page.readError,
            tone: 'danger',
          });
        throw error;
      } finally {
        requests.current.delete(controller);
        if (ids === 'all') {
          readingAll.current = false;
          if (mounted.current) setBusy(false);
        }
      }
    },
    [client, isCurrent, queryKey, viewerId, t.page.allRead, t.page.readError],
  );
  const observe = useNotificationReader(unreadObservations, markRead, rootEl);
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = query;
  useEffect(() => {
    const target = sentinel.current;
    if (
      !target ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError ||
      typeof IntersectionObserver === 'undefined'
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage();
      },
      { root: rootEl, rootMargin: '160px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [rootEl, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  return (
    <div className="space-y-3">
      <header
        className={
          shell.available
            ? '-mx-4 flex min-h-15 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 t:-mx-6'
            : 'flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 d:px-5'
        }
      >
        <h1 className="text-xl font-semibold tracking-tight">{t.page.title}</h1>
        <div
          className={
            shell.available
              ? 'ml-auto flex items-center gap-1'
              : 'flex items-center gap-1'
          }
        >
          {query.data && (unreadCount > 0 || highlighted.size > 0) && (
            <Button
              appearance="ghost"
              tone="neutral"
              size="sm"
              className={shell.available ? 'h-11 gap-2 text-sm' : 'h-11 d:h-8'}
              loading={busy}
              onClick={() => {
                void markRead('all').catch(() => {});
              }}
            >
              <CheckCheck
                className={shell.available ? 'size-7' : 'size-4'}
                aria-hidden="true"
              />
              {t.page.readAll}
            </Button>
          )}
          {settingsButton}
        </div>
      </header>
      {settings}
      {query.isPending ? (
        <NotificationSkeleton label={t.page.loading} />
      ) : !query.data ? (
        <div role="alert" className="space-y-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">{t.page.loadError}</p>
          <Button
            appearance="outline"
            tone="neutral"
            onClick={() => {
              void query.refetch();
            }}
          >
            {t.page.retry}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-20 text-muted-foreground">
          <NotificationIcon className="size-9" />
          <p className="text-sm">{t.page.empty}</p>
        </div>
      ) : (
        <>
          <ul className="-mx-4 t:-mx-6 d:mx-0">
            {groups.flatMap((group) => {
              const isHighlighted = (index: number) => {
                const item = group.items[index];
                return !!item && (item.status === 'UNREAD' || highlighted.has(item.id));
              };
              return [
                <li key={`date-${group.key}`} className="px-4 py-2 t:px-6 d:px-5">
                  <h2 className="text-xs font-medium text-muted-foreground">
                    {t.page[group.key]}
                  </h2>
                </li>,
                ...group.items.map((notification, index) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    t={t}
                    language={language}
                    highlighted={isHighlighted(index)}
                    highlightPosition={
                      isHighlighted(index - 1)
                        ? isHighlighted(index + 1)
                          ? 'middle'
                          : 'end'
                        : isHighlighted(index + 1)
                          ? 'start'
                          : 'single'
                    }
                    observeRef={observe(notification.id)}
                    isCurrent={isCurrent}
                    onResolved={() => {
                      void client.invalidateQueries({ queryKey });
                    }}
                  />
                )),
              ];
            })}
          </ul>
          {query.isError && (
            <p role="alert" className="text-center text-sm text-danger-text">
              {t.page.loadError}
            </p>
          )}
          {query.hasNextPage && (
            <div ref={sentinel} className="flex justify-center py-5">
              <Button
                appearance="ghost"
                tone="neutral"
                loading={query.isFetchingNextPage}
                disabled={query.isFetching && !query.isFetchingNextPage}
                onClick={() => {
                  void query.fetchNextPage();
                }}
              >
                {query.isFetchNextPageError ? t.page.retry : t.page.loadMore}
              </Button>
            </div>
          )}
          {query.isError && !query.hasNextPage && (
            <Button
              appearance="ghost"
              tone="neutral"
              onClick={() => {
                void query.refetch();
              }}
            >
              {t.page.retry}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

export function NotificationSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="-mx-4 t:-mx-6 d:mx-0">
      <span className="sr-only">{label}</span>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex gap-3 px-4 py-4 t:gap-4 t:px-6 d:px-5">
          <Skeleton className="size-10 shrink-0" radius="full" motion="none" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-4/5" motion="none" />
            <Skeleton className="h-4 w-3/5" motion="none" />
            <Skeleton className="h-3 w-24" motion="none" />
          </div>
          <span className="size-1.5 shrink-0" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}
