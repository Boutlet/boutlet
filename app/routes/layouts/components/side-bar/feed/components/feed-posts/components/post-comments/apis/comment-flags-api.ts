import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type { CommentFlagResponse } from './types/comment-flags.types';

interface FlagCommentArgs {
  postId: string;
  commentId: string;
  reason?: string;
}

export async function flagComment(args: FlagCommentArgs) {
  const response = await safeFetch<CommentFlagResponse, HandledError>(
    `/api/posts/${args.postId}/comments/${args.commentId}/flags`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason: args.reason,
      }),
    },
  );
  return response;
}
