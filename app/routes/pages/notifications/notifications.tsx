import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { notificationsPageLoader } from '~/.server/controllers/home/home.controller';
import { Button } from '~/components/ui/button';
import { useNotificationReadObserver } from '~/hooks/use-notification-read-observer';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { notificationsList } from '~/lib/api/notifications/notifications-list.api';
import { mergeMeta } from '~/lib/meta';
import { scrollToTopInstant } from '~/lib/scroll';
import NotificationSkeleton from '~/routes/layouts/components/side-bar/notification/components/notification-skeleton';
import { useFeedStore } from '~/stores/use-feed-store';
import { useNotificationStore } from '~/stores/use-notification-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import NotificationHeader from './components/notification-header';
import NotificationItem from './components/notification-item';

export const loader = async (args: LoaderFunctionArgs) => {
  return notificationsPageLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function NotificationsPage() {
  const { t, user } = useRootLoaderData();
  const { notifications, addNotifications, cursor, setCursor, readNotifications } =
    useNotificationStore();
  const syncHighlightedIds = useNotificationStore((s) => s.syncHighlightedIds);
  const { setLoginOpen } = useSideMenuStore();

  // 알림 상태와 하이라이트 동기화
  useEffect(() => {
    syncHighlightedIds();
  }, [syncHighlightedIds]);

  // 진입 시 스크롤 최상단으로 이동
  useLayoutEffect(() => {
    const el = useRootScrollStore.getState().getRootEl();
    if (!el) return;
    scrollToTopInstant(el);
  }, []);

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
      rootEl: useRootScrollStore.getState().getRootEl(),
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

  // 페이지 벗어날 때 스크롤 복원 요청
  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-2 flex h-full w-full max-w-140 flex-col pb-6">
        <NotificationHeader />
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
    </div>
  );
}
