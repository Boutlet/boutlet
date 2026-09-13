import type { HandledError } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

import type { PostsListArgs, PostsListResult } from './types/post.types';

export async function postsList(
  args: PostsListArgs,
  options: Omit<RequestInit, 'method' | 'body'> = {},
) {
  const { cursor, ...filters } = args;
  const query = new URLSearchParams(formatQuery(filters));
  // Legacy filter encoding is retained; an opaque cursor must be encoded only once.
  if (cursor != null) query.set('cursor', cursor);
  const response = await safeFetch<PostsListResult, HandledError>(`/api/posts?${query}`, {
    credentials: 'include',
    ...options,
    method: 'GET',
  });
  return response;
}
