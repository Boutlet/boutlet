import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type { PostFlagResponse } from './types/post-flag.types';

interface FlagPostArgs {
  postId: string;
  reason?: string;
}

export async function flagPost(args: FlagPostArgs) {
  const response = await safeFetch<PostFlagResponse, HandledError>(
    `/api/posts/${args.postId}/flags`,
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
