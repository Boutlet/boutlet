import type { HandledError } from '~/common/types/common.types';
import { type FetchJsonResult, safeFetch } from '~/lib/fetch';

import type { NotificationPage } from './notifications.types';

function unwrap<T>(response: FetchJsonResult<T, HandledError>): T {
  if (response.ok === false)
    throw new Error(response.data?.error?.message ?? 'Notification request failed');
  return response.data;
}

export async function fetchNotificationPage(
  cursor: string | null,
  signal: AbortSignal,
): Promise<NotificationPage> {
  const params = new URLSearchParams({ limit: '20' });
  if (cursor) params.set('cursor', cursor);
  const [page, count] = await Promise.all([
    safeFetch<NotificationPage, HandledError>(`/api/notifications?${params}`, {
      credentials: 'include',
      signal,
    }).then(unwrap),
    cursor
      ? undefined
      : safeFetch<number, HandledError>('/api/notifications/unread/count', {
          credentials: 'include',
          signal,
        }).then(unwrap),
  ]);
  signal.throwIfAborted();
  return { ...page, unreadCount: count };
}

export async function readNotifications(ids: string[] | 'all', signal: AbortSignal) {
  if (Array.isArray(ids) && ids.length === 0) return;
  unwrap(
    await safeFetch<{ updated: boolean }, HandledError>(
      ids === 'all' ? '/api/notifications/read/all' : '/api/notifications/read',
      {
        method: 'POST',
        credentials: 'include',
        signal,
        ...(ids !== 'all' && {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notificationIds: ids }),
        }),
      },
    ),
  );
}
