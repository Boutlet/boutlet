import { useEffect, useState } from 'react';

import { fetchJson } from '~/lib/utils';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useStreamStore } from '~/stores/use-stream-store';

// import { useToast } from '../use-toast';
import type { ClientNotification } from './types/alerts';

export default function useAlerts() {
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const {
    notifications: initialNotifications,
    unreadNotificationsCount: initialUnreadNotificationsCount,
  } = useDefaultLoaderData();
  useEffect(() => {
    if (initialNotifications && initialNotifications instanceof Promise) {
      initialNotifications
        .then((data) => {
          if (Array.isArray(data?.items)) {
            setNotifications(data.items as unknown as ClientNotification[]);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialNotifications]);
  useEffect(() => {
    if (
      initialUnreadNotificationsCount &&
      initialUnreadNotificationsCount instanceof Promise
    ) {
      initialUnreadNotificationsCount
        .then((data) => {
          if (typeof data === 'number') {
            setUnreadNotificationsCount(data);
          }
        })
        .catch((error) => console.error(error));
    }
  }, [initialUnreadNotificationsCount]);

  const streamStore = useStreamStore();
  // const toast = useToast();
  useEffect(() => {
    if (streamStore.addedNotifications.length > 0) {
      // toast.add({
      //   title: 'New Notification',
      //   description: `You have ${streamStore.addedNotifications.length} new notification(s).`,
      // });
      requestAnimationFrame(() => {
        setNotifications((prev) => [...streamStore.addedNotifications, ...prev]);
        setUnreadNotificationsCount(
          (prev) => prev + streamStore.addedNotifications.length,
        );
      });
    }
  }, [streamStore.addedNotifications]);

  // 모든 알림 읽음 처리
  const markAll = () => {
    // 현재 new 알림을 newIds에 저장
    setNewIds(new Set(notifications.filter((n) => !n.readAt).map((n) => n.id)));
    // 낙관적 업데이트
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: new Date().toISOString() })),
    );
    setUnreadNotificationsCount(0);
    fetchJson('/api/me/notifications', { method: 'PUT' }).catch((error) => {
      console.error('Failed to mark all notifications as read:', error);
    });
  };

  const clearNewIds = () => {
    setNewIds(new Set());
  };

  return {
    notifications,
    unreadNotificationsCount,
    newIds,
    markAll,
    clearNewIds,
  };
}
