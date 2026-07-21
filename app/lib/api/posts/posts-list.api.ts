import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type { PostsListArgs, PostsListResult } from './types/post.types';

export async function postsList(args: PostsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<PostsListResult, HandledError>(`/api/posts?${query}`, {
    method: 'GET',
    credentials: 'include',
  });
  return response;
}
