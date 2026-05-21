import { useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';

import NotificationHeader from './components/notification-header';

export default function MobileNotification() {
  // * 스크롤 위치 최상단으로
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  return (
    <div className="flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100dvh-48px)] shrink grow"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <NotificationHeader scrolled={scrolled} />
        <div className="flex flex-col">
          {/* {notifications.map((notification) => (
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
          )} */}
        </div>
      </ScrollArea>
    </div>
  );
}
