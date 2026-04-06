import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { UserPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

export async function findMentionUsers(handle: string, options?: RequestInit) {
  const query = formatQuery({
    handle,
  });
  const response = await safeFetch<SearchResult<UserPreview>, HandledError>(
    `/api/posts/mention/users?${query}`,
    {
      method: 'GET',
      credentials: 'include',
      ...options,
    },
  );
  return response;
}
