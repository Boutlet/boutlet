import { create } from 'zustand';

import {
  markAllNotificationsAsRead,
  markNotificationsAsRead,
} from '~/lib/api/notifications/notification-read.api';

const BATCH_DELAY_MS = 500;
let timeoutId: ReturnType<typeof setTimeout> | null = null;
const pendingReadIds = new Set<string>();

const throttleFetchRead = (readIds: string[]) => {
  for (const readId of readIds) {
    pendingReadIds.add(readId);
  }
  if (timeoutId) return;
  timeoutId = setTimeout(() => {
    const ids = [...pendingReadIds];
    pendingReadIds.clear();
    timeoutId = null;
    if (ids.length === 0) return;
    markNotificationsAsRead(ids)
      .then(({ ok, data }) => {
        if (ok === false) {
          console.error(
            'Error marking notifications as read:',
            data.error?.message || 'Unknown error',
          );
        }
      })
      .catch((error) => {
        console.error('Error marking notifications as read:', error);
      });
  }, BATCH_DELAY_MS);
};

// * Notification Store
export interface NotificationStore {
  notifications: any[] | null;
  highlightedIds: Set<string>;
  setNotifications: (notifications: any[] | null) => void;
  syncHighlightedIds: () => void;
  clearHighlightedIds: () => void;
  prependNotifications: (notifications: any[]) => void;
  addNotifications: (notifications: any[]) => void;
  readNotifications: (readIds: string[], fetch?: boolean) => void;
  markAllAsRead: (fetch?: boolean) => void;

  cursor: string | null;
  setCursor: (cursor: string | null) => void;

  unreadNotificationsCount: number;
  setUnreadNotificationsCount: (unreadNotificationsCount: number) => void;
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: null,
  highlightedIds: new Set<string>(),
  setNotifications: (notifications) => {
    set({ notifications });
    get().syncHighlightedIds();
  },
  syncHighlightedIds: () =>
    set((state) => ({
      highlightedIds: new Set(
        (state.notifications ?? []).filter((n) => n.status === 'UNREAD').map((n) => n.id),
      ),
    })),
  clearHighlightedIds: () => set({ highlightedIds: new Set<string>() }),
  prependNotifications: (notifications) =>
    set((state) => {
      const highlightedIds = new Set(state.highlightedIds);
      for (const notification of notifications) {
        if (notification.status === 'UNREAD') {
          highlightedIds.add(notification.id);
        }
      }
      return {
        notifications: [...notifications, ...(state.notifications ?? [])],
        highlightedIds,
      };
    }),
  addNotifications: (notifications) =>
    set((state) => ({ notifications: [...state.notifications, ...notifications] })),
  readNotifications: (readIds, fetch = true) => {
    const idSet = new Set(readIds);
    set((state) => {
      let unreadDecrement = 0;
      const notifications = state.notifications?.map((notification) => {
        if (!idSet.has(notification.id) || notification.status !== 'UNREAD') {
          return notification;
        }
        unreadDecrement += 1;
        return {
          ...notification,
          status: 'READ',
          readAt: new Date().toISOString(),
        };
      });
      return {
        notifications,
        unreadNotificationsCount: Math.max(
          0,
          state.unreadNotificationsCount - unreadDecrement,
        ),
      };
    });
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
      highlightedIds: new Set<string>(),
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
