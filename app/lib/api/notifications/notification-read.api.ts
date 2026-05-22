import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

export async function markNotificationsAsRead(notificationIds: string[]) {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    '/api/notifications/read',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ notificationIds }),
    },
  );
  return response;
}

export async function markAllNotificationsAsRead() {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    '/api/notifications/read/all',
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}
