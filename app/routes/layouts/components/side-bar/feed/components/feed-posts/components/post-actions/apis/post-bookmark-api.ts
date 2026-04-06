import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type { PostBookmarkResponse } from './types/reaction-api.types';

interface AddOrRemovePostBookmarkArgs {
  postId: string;
}

export async function addPostBookmark(args: AddOrRemovePostBookmarkArgs) {
  const response = await safeFetch<PostBookmarkResponse, HandledError>(
    `/api/posts/${args.postId}/bookmark`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function removePostBookmark(args: AddOrRemovePostBookmarkArgs) {
  const response = await safeFetch<PostBookmarkResponse, HandledError>(
    `/api/posts/${args.postId}/bookmark`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}
