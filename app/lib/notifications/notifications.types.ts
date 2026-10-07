import type { NotificationsJson } from '~/.server/locales/locales.types';
import type { SafeNotification } from '~/common/types/data.types';

export type NotificationDictionary = NotificationsJson['notifications'];
export type NotificationPage = {
  items: SafeNotification[];
  cursor: string | null;
  unreadCount?: number;
  snapshotAsOf?: string;
  /** Local counter guards read responses against a newer realtime snapshot. */
  realtimeRevision?: number;
};
export type NotificationReadObservation = { id: string; version: number };
export type NotificationReadSnapshot =
  | { observations: NotificationReadObservation[] }
  | { before: string };
export type NotificationReadResult = {
  updated: boolean;
  unreadCount?: number;
  snapshotAsOf?: string;
};
export const notificationsKey = (viewerId: string) =>
  ['lists', 'notifications', { viewerId }] as const;
export const notificationUnreadCountKey = (viewerId: string) =>
  ['lists', 'notifications-unread-count', { viewerId }] as const;
