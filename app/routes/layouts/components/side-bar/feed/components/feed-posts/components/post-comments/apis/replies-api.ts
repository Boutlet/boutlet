import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafeReplyComment } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface RepliesListArgs {
  parentCommentId: string;
  postId: string;
  authorId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function repliesList(args: RepliesListArgs) {
  const query = formatQuery({
    authorId: args.authorId,
    orderBy: args.orderBy,
    limit: args.limit,
    ...(args.cursor && { cursor: args.cursor }),
  });
  const response = await safeFetch<SearchResult<SafeReplyComment>, HandledError>(
    `/api/posts/${args.postId}/comments/${args.parentCommentId}/replies?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
