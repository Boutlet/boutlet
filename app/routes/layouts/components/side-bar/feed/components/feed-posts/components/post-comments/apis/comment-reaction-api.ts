import type { ReactionKind } from '@prisma/client';

import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type {
  CommentReactionCreateResponse,
  CommentReactionDeleteResponse,
} from './types/comment-reaction-api.types';

interface CreateOrDeleteCommentReactionArgs {
  postId: string;
  commentId: string;
  kind: ReactionKind;
}

export async function createCommentReaction(args: CreateOrDeleteCommentReactionArgs) {
  const query = formatQuery({
    kind: args.kind,
  });
  const response = await safeFetch<CommentReactionCreateResponse, HandledError>(
    `/api/posts/${args.postId}/comments/${args.commentId}/reactions?${query}`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function deleteCommentReaction(args: CreateOrDeleteCommentReactionArgs) {
  const query = formatQuery({
    kind: args.kind,
  });
  const response = await safeFetch<CommentReactionDeleteResponse, HandledError>(
    `/api/posts/${args.postId}/comments/${args.commentId}/reactions?${query}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}
