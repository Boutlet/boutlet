import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafeComment } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type { CommentDeleteResponse } from './types/comment-api.types';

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
    `/api/posts/${args.postId}/comments?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}

interface CreateCommentArgs {
  postId: string;
  content: string;
  parentCommentId?: string;
}

export async function createComment(args: CreateCommentArgs) {
  const body = JSON.stringify({
    content: args.content,
    ...(args.parentCommentId && { parentCommentId: args.parentCommentId }),
  });
  const response = await safeFetch<SafeComment, HandledError>(
    `/api/posts/${args.postId}/comments`,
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

interface UpdateCommentArgs {
  postId: string;
  commentId: string;
  content: string;
}

export async function updateComment(args: UpdateCommentArgs) {
  const body = JSON.stringify({
    content: args.content,
  });
  const response = await safeFetch<SafeComment, HandledError>(
    `/api/posts/${args.postId}/comments/${args.commentId}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body,
    },
  );
  return response;
}

interface DeleteCommentArgs {
  postId: string;
  commentId: string;
  parentCommentId?: string;
}

export async function deleteComment(args: DeleteCommentArgs) {
  const querystring = args.parentCommentId
    ? `?${formatQuery({ parentCommentId: args.parentCommentId })}`
    : '';
  const response = await safeFetch<CommentDeleteResponse, HandledError>(
    `/api/posts/${args.postId}/comments/${args.commentId}${querystring}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}
