import type { HandledError } from '~/common/types/common.types';
import { type FetchJsonResult, safeFetch } from '~/lib/fetch';

import type {
  NotificationPage,
  NotificationReadResult,
  NotificationReadSnapshot,
} from './notifications.types';

function unwrap<T>(response: FetchJsonResult<T, HandledError>): T {
  if (response.ok === false)
    throw new Error(response.data?.error?.message ?? 'Notification request failed');
  return response.data;
}

export async function fetchNotificationUnreadCount(signal: AbortSignal): Promise<number> {
  const count = unwrap(
    await safeFetch<number, HandledError>('/api/notifications/unread/count', {
      credentials: 'include',
      cache: 'no-store',
      signal,
    }),
  );
  if (!Number.isInteger(count) || count < 0) throw new Error('Invalid unread count');
  signal.throwIfAborted();
  return count;
}

export async function fetchNotificationPage(
  cursor: string | null,
  signal: AbortSignal,
): Promise<NotificationPage> {
  const params = new URLSearchParams({ limit: '20' });
  if (cursor) params.set('cursor', cursor);
  const page = unwrap(
    await safeFetch<NotificationPage, HandledError>(`/api/notifications?${params}`, {
      credentials: 'include',
      signal,
    }),
  );
  // Current servers return count and snapshot together. Keep older endpoints usable.
  if (!cursor && page.unreadCount === undefined)
    page.unreadCount = await fetchNotificationUnreadCount(signal);
  signal.throwIfAborted();
  return page;
}

export async function readNotifications(
  snapshot: NotificationReadSnapshot,
  signal: AbortSignal,
): Promise<NotificationReadResult> {
  const all = 'before' in snapshot;
  if (!all && snapshot.observations.length === 0) return { updated: false };
  return unwrap(
    await safeFetch<NotificationReadResult, HandledError>(
      all ? '/api/notifications/read/all' : '/api/notifications/read',
      {
        method: 'POST',
        credentials: 'include',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          all
            ? { before: snapshot.before }
            : {
                notificationIds: snapshot.observations.map((item) => item.id),
                observations: snapshot.observations,
              },
        ),
      },
    ),
  );
}
