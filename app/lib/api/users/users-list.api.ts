import type { HandledError } from '~/common/types/common.types';
import type { UserSearchItem } from '~/common/types/data.types';
import { formatQuery } from '~/lib/utils';
import { webSessionGet } from '~/lib/web-session-fetch';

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
  const response = await webSessionGet<UserSearchResult, HandledError>(
    `/api/users?${query}`,
    { signal },
  );
  return response;
}
