import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { UserPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface UsersListArgs {
  keyword?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function usersList(args: UsersListArgs, signal?: AbortSignal) {
  const query = formatQuery(args);
  const response = await safeFetch<SearchResult<UserPreview>, HandledError>(
    `/api/users?${query}`,
    {
      method: 'GET',
      credentials: 'include',
      signal,
    },
  );
  return response;
}
