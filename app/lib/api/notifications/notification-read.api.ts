import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import type { NotificationReadObservation } from '~/lib/notifications/notifications.types';

export async function markNotificationsAsRead(
  notificationIds: string[],
  observations?: NotificationReadObservation[],
) {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    '/api/notifications/read',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        notificationIds,
        ...(observations && { observations }),
      }),
    },
  );
  return response;
}

export async function markAllNotificationsAsRead(before: string) {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    '/api/notifications/read/all',
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ before }),
    },
  );
  return response;
}
