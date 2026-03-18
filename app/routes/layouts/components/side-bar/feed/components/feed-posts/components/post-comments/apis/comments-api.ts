import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafeComment } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type {
  CommentCreateResponse,
  CommentDeleteResponse,
} from './types/comment-api.types';

interface CommentListArgs {
  postId: string;
  authorId?: string;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function commentsList(args: CommentListArgs) {
  const query = formatQuery({
    authorId: args.authorId,
    orderBy: args.orderBy,
    limit: args.limit,
    ...(args.cursor && { cursor: args.cursor }),
  });
  const response = await safeFetch<SearchResult<SafeComment>, HandledError>(
    `/post/${args.postId}/comments?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}

interface createCommentArgs {
  postId: string;
  content: string;
  parentCommentId?: string;
}

export async function createComment(args: createCommentArgs) {
  const body = JSON.stringify({
    content: args.content,
    ...(args.parentCommentId && { parentCommentId: args.parentCommentId }),
  });
  const response = await safeFetch<CommentCreateResponse, HandledError>(
    `/post/${args.postId}/comments`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body,
    },
  );
  return response;
}

interface deleteCommentArgs {
  postId: string;
  commentId: string;
  parentCommentId?: string;
}

export async function deleteComment(args: deleteCommentArgs) {
  const querystring = args.parentCommentId
    ? `?${formatQuery({ parentCommentId: args.parentCommentId })}`
    : '';
  const response = await safeFetch<CommentDeleteResponse, HandledError>(
    `/post/${args.postId}/comments/${args.commentId}${querystring}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}
