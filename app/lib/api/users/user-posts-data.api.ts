import type { HandledError } from '~/common/types/common.types';
import type { AuthorPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface UserPostsDataArgs {
  handle: string;
}

export async function userPostsData(args: UserPostsDataArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<{ authorData: AuthorPreview }, HandledError>(
    `/api/users/posts-data?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
