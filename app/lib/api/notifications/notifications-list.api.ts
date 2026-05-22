import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafeNotification } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface NotificationsListArgs {
  actorUserId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function notificationsList(args: NotificationsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<SearchResult<SafeNotification>, HandledError>(
    `/api/notifications?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
