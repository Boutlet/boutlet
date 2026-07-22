import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { ScrollArea } from '~/components/ui/scroll-area';
import { useNotificationReadObserver } from '~/hooks/use-notification-read-observer';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { notificationsList } from '~/lib/api/notifications/notifications-list.api';
import { cn } from '~/lib/utils';
import { useNotificationStore } from '~/stores/use-notification-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import NotificationHeader from './components/notification-header';
import NotificationItem from './components/notification-item';
import NotificationSkeleton from './components/notification-skeleton';

interface Props {
  scrollAreaClassName?: string;
}

export default function Notification({ scrollAreaClassName }: Props) {
  const { t, user } = useRootLoaderData();
  const { notifications, addNotifications, cursor, setCursor, readNotifications } =
    useNotificationStore();
  const tab = useSideBarStore((s) => s.tab);
  const syncHighlightedIds = useNotificationStore((s) => s.syncHighlightedIds);
  const { setLoginOpen } = useSideBarStore();

  // 알림 상태와 하이라이트 동기화
  useEffect(() => {
    if (tab === SideBarTab.ALERT) {
      syncHighlightedIds();
    }
  }, [tab, syncHighlightedIds]);

  // * 스크롤 위치 최상단으로
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  // 읽음 처리
  const unreadIds = useMemo(
    () =>
      user
        ? (notifications?.filter((n) => n.status === 'UNREAD').map((n) => n.id) ?? [])
        : [],
    [notifications, user],
  );
  const { observe } = useNotificationReadObserver({
    unreadIds,
    onRead: readNotifications,
    options: {
      threshold: 0.5,
      delayMs: 600,
      rootRef: scrollRef,
    },
  });

  // * 알림 무한 스크롤
  const [isLoading, setIsLoading] = useState(false);
  const moreNotifications = () => {
    if (isLoading) return;
    setIsLoading(true);
    notificationsList({
      limit: 20,
      cursor,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          console.error(data.error?.message || 'Notifications list fetch failed');
          return;
        }
        if (!data.items) return;
        addNotifications(data.items);
        setCursor(data.cursor ?? null);
      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };
  const { observerTarget } = useObserver(notifications ?? [], () => moreNotifications(), {
    threshold: 1,
    rootMargin: '50px',
  });

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className={cn('h-[calc(100vh-500px)] shrink grow', scrollAreaClassName)}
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
            <NotificationItem
              key={notification.id}
              notification={notification}
              observeRef={observe(notification.id)}
            />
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
                {t.header.login.loginShort}
              </Button>
            </div>
          )}
          {user && (!notifications || isLoading) && <NotificationSkeleton />}
          {user && observerTarget && cursor !== null && !isLoading && (
            <div ref={observerTarget} />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
