import { useEffect, useState } from 'react';

import { NOTIFICATIONS_PAGE_SIZE } from '~/common/config';
import { fetchJson, formatQuery } from '~/lib/utils';
import useDefaultLoaderData from '~/routes/layouts/hooks/use-default-loader-data';
import { useStreamStore } from '~/stores/use-stream-store';

// import { useToast } from '../use-toast';
import type { ClientNotification } from './types/alerts';

export default function useAlerts() {
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [offset, setOffset] = useState<number | null>(0);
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
            setOffset(data.offset ?? null);
          }
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoading(false);
        });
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

  // * 실시간 알림 추가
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
        setNewIds((prev) => {
          const updated = new Set(prev);
          streamStore.addedNotifications.forEach((n) => updated.add(n.id));
          return updated;
        });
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

  const fetchNotifications = async (ofs: number) => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const query = formatQuery({
        limit: NOTIFICATIONS_PAGE_SIZE,
        offset: ofs,
      });
      const data = await fetchJson<{
        items: ClientNotification[];
        offset: number | null;
      }>(`/api/me/notifications?${query}`);
      if ((data as any)?.message) {
        throw new Error((data as any).message);
      }
      return data;
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const moreNotifications = async () => {
    if (offset === null) return;
    const data = await fetchNotifications(offset);
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      setNotifications((prev) => {
        if (prev) {
          return [...prev, ...data.items] as unknown as ClientNotification[];
        }
        return data.items as unknown as ClientNotification[];
      });
      setNewIds((prev) => {
        const updated = new Set(prev);
        data.items.forEach((n) => {
          if (!n.readAt) {
            updated.add(n.id);
          }
        });
        return updated;
      });
    }
    setOffset(data?.offset ?? null);
  };

  return {
    isLoading,
    notifications,
    offset,
    unreadNotificationsCount,
    newIds,
    markAll,
    clearNewIds,
    moreNotifications,
  };
}
