import type { NotificationsJson } from '~/.server/locales/locales.types';
import type { SafeNotification } from '~/common/types/data.types';

export type NotificationDictionary = NotificationsJson['notifications'];
export type NotificationPage = {
  items: SafeNotification[];
  cursor: string | null;
  unreadCount?: number;
};
export const notificationsKey = (viewerId: string) =>
  ['lists', 'notifications', { viewerId }] as const;
