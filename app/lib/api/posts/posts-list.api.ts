import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafePostWithDocument } from '~/common/types/safe-data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface PostsListArgs {
  authorId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function postsList(args: PostsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<SearchResult<SafePostWithDocument>, HandledError>(
    `/post?${query}`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}
