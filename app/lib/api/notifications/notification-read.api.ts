import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

export async function markAllNotificationsAsRead() {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    '/api/notifications/read',
    {
      method: 'PUT',
      credentials: 'include',
    },
  );
  return response;
}
