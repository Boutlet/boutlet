import type { HandledError } from '~/common/types/common.types';
import type { UserSearchItem } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface UsersListArgs {
  keyword: string;
  limit?: number;
}

export type UserSearchResult = { cursor: null; items: UserSearchItem[] };

export async function usersList(args: UsersListArgs, signal?: AbortSignal) {
  const query = formatQuery({
    keyword: args.keyword,
    ...(args.limit !== undefined && { limit: args.limit }),
  });
  const response = await safeFetch<UserSearchResult, HandledError>(
    `/api/users?${query}`,
    { method: 'GET', credentials: 'include', signal },
  );
  return response;
}
