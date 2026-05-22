import { useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useNotificationStore } from '~/stores/use-notification-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import NotificationHeader from './components/notification-header';
import NotificationItem from './components/notification-item';

export default function Notification() {
  const { t, user } = useRootLoaderData();
  const { notifications } = useNotificationStore();
  const { setLoginOpen } = useSideBarStore();

  // * 스크롤 위치 최상단으로
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  // * 알림 무한 스크롤
  // const { observerTarget } = useObserver(notifications ?? [], () => moreNotifications(), {
  //   threshold: 1,
  //   rootMargin: '50px',
  // });

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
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
        <NotificationHeader scrolled={scrolled} />
        <div className="flex flex-col pb-10">
          {notifications?.map((notification) => (
            <NotificationItem key={notification.id} notification={notification} />
          ))}
          {notifications?.length === 0 && (
            <p className="mt-8 w-full truncate text-center text-sm text-muted-foreground/90">
              {t.sideBar.notifications.noNotifications}
            </p>
          )}
          {!user && (
            <div className="mt-8 flex flex-col items-center justify-center gap-4">
              <p className="text-sm text-muted-foreground/90">
                {t.sideBar.notifications.needLogin}
              </p>
              <Button
                variant="secondary"
                size="lg"
                className="text-sm"
                onClick={() => setLoginOpen(true)}
              >
                {t.header.login.login}
              </Button>
            </div>
          )}
          {/* {observerTarget && offset !== null && !isLoading && (
            <div ref={observerTarget} />
          )} */}
          {/* {isLoading && <NotificationSkeleton />} */}
        </div>
      </ScrollArea>
    </div>
  );
}
