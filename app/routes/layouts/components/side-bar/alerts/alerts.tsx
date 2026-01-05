import { useEffect, useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import type { AlertsType } from '~/hooks/use-alerts/types/alerts';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import AlertHeader from './components/alert-header';
import NotificationItem from './components/notification-item';

interface Props {
  alerts: AlertsType;
}

export default function Alerts({ alerts }: Props) {
  const { t } = useRootLoaderData();
  const { notifications } = alerts;

  // * 스크롤 위치 최하단으로
  const prevLastLogId = useRef<string>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (
      scrollRef.current &&
      notifications.length > 0 &&
      notifications[notifications.length - 1].id !== prevLastLogId.current
    ) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      prevLastLogId.current = notifications[notifications.length - 1].id;
    }
  }, [notifications]);

  useEffect(() => {
    // console.log('notifications', notifications);
  }, [notifications]);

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
          className={cn('transition-[border-bottom] duration-75', {
            'border-b': scrolled,
          })}
          empty={notifications.length === 0}
        />
        <div className="flex flex-col">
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
        </div>
      </ScrollArea>
    </div>
  );
}
