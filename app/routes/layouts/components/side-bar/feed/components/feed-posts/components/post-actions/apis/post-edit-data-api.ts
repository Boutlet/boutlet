import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';

import type { PostEditDataResponse } from './types/post-edit-data.types';

export async function postEditData(postId: string) {
  const response = await safeFetch<PostEditDataResponse, HandledError>(
    `/api/posts/${postId}/edit-data`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
