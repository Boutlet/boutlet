import { useEffect, useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import { Skeleton } from '~/components/ui/skeleton';
import type { AlertsType } from '~/hooks/use-alerts/types/alerts';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import AlertHeader from './components/alert-header';
import NotificationItem from './components/notification-item';

interface Props {
  alerts: AlertsType;
}

export default function Alerts({ alerts }: Props) {
  const { t } = useRootLoaderData();
  const { isLoading, notifications, offset, moreNotifications } = alerts;

  // * 스크롤 위치 최상단으로
  const prevLastLogId = useRef<string>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (
      scrollRef.current &&
      notifications.length > 0 &&
      notifications[notifications.length - 1].id !== prevLastLogId.current
    ) {
      scrollRef.current.scrollTop = 0;
      prevLastLogId.current = notifications[notifications.length - 1].id;
    }
  }, [notifications]);

  useEffect(() => {
    // console.log('notifications', notifications);
  }, [notifications]);

  // * 알림 무한 스크롤
  const { observerTarget } = useObserver(notifications ?? [], () => moreNotifications(), {
    threshold: 1,
    rootMargin: '50px',
  });

  return (
    <div className="flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100vh-500px)] shrink grow"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <AlertHeader
          className={cn(
            'border-b border-transparent transition-[border-bottom] duration-75',
            {
              'border-border': scrolled,
            },
          )}
          empty={notifications.length === 0}
        />
        <div className="flex flex-col pb-10">
          {notifications.map((notification) => (
            // <AlertItem key={notification.id} notification={notification} />
            <NotificationItem
              key={notification.id}
              notification={notification}
              isNew={alerts.newIds.has(notification.id)}
            />
          ))}
          {notifications.length === 0 && (
            <p className="mt-8 w-full truncate text-center text-xs text-muted-foreground/80">
              {t.sideBar.alerts.noAlerts}
            </p>
          )}
          {observerTarget && offset !== null && !isLoading && (
            <div ref={observerTarget} />
          )}
          {isLoading && <NotificationSkeleton />}
        </div>
      </ScrollArea>
    </div>
  );
}

function NotificationSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('w-full px-3 py-1.5', className)}>
      <div className="flex h-16 items-center gap-2.75 rounded-lg border p-4">
        <Skeleton className="size-3.5 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-3.5 w-1/2" />
      </div>
    </div>
  );
}
