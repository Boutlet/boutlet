import { create } from 'zustand';

import { markAllNotificationsAsRead } from '~/lib/api/notifications/notification-read.api';
import { fetchJson } from '~/lib/utils';

const DELAY = 200; // 쓰로틀 딜레이(ms)
let timeoutId: NodeJS.Timeout | null = null;
let lastReadIds: string[] = [];

const throttleFetchRead = (readIds: string[]) => {
  for (const readId of readIds) {
    lastReadIds.push(readId);
  }
  if (timeoutId) return;
  timeoutId = setTimeout(() => {
    fetchJson('/api/me/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ readIds: lastReadIds }),
    }).catch((error) => {
      console.error('Error fetching read notifications:', error);
    });
    timeoutId = null;
    lastReadIds = [];
  }, DELAY);
};

// * Notification Store
export interface NotificationStore {
  notifications: any[] | null;
  setNotifications: (notifications: any[] | null) => void;
  prependNotifications: (notifications: any[]) => void;
  addNotifications: (notifications: any[]) => void;
  readNotifications: (readIds: string[], fetch?: boolean) => void;
  markAllAsRead: (fetch?: boolean) => void;

  cursor: string | null;
  setCursor: (cursor: string | null) => void;

  unreadNotificationsCount: number;
  setUnreadNotificationsCount: (unreadNotificationsCount: number) => void;
}

export const useNotificationStore = create<NotificationStore>((set, _get) => ({
  notifications: null,
  setNotifications: (notifications) => set({ notifications }),
  prependNotifications: (notifications) =>
    set((state) => ({
      notifications: [...notifications, ...(state.notifications ?? [])],
    })),
  addNotifications: (notifications) =>
    set((state) => ({ notifications: [...state.notifications, ...notifications] })),
  readNotifications: (readIds, fetch = true) => {
    set((state) => ({
      notifications: state.notifications?.map((notification) => ({
        ...notification,
        status: notification.status === 'UNREAD' ? 'READ' : notification.status,
      })),
    }));
    if (fetch) {
      throttleFetchRead(readIds);
    }
  },
  markAllAsRead: (fetch = true) => {
    set((state) => ({
      notifications: state.notifications?.map((notification) => ({
        ...notification,
        status: 'READ',
        readAt: new Date().toISOString(),
      })),
      unreadNotificationsCount: 0,
    }));
    if (fetch) {
      markAllNotificationsAsRead().then(({ ok, data }) => {
        if (ok === false) {
          console.error(
            'Error marking all notifications as read:',
            data.error?.message || 'Unknown error',
          );
        }
      });
    }
  },

  cursor: null,
  setCursor: (cursor) => set({ cursor }),

  unreadNotificationsCount: 0,
  setUnreadNotificationsCount: (unreadNotificationsCount) =>
    set({ unreadNotificationsCount }),
}));
