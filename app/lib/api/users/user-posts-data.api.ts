import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { AuthorPreview, SafePost } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

export type UserPinnedPostsBundle = SearchResult<SafePost> & {
  filesById: RenderFilesById;
  codeHtmlsByPostId: Record<string, RenderCodeHtmlsById>;
  paywallsByPostId: Record<string, RenderPaywallsByKey>;
  lockedPaywallsByPostId: Record<string, RenderLockedPaywallsByKey>;
};

interface UserPostsDataArgs {
  handle: string;
}

export async function userPostsData(args: UserPostsDataArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<
    { authorData: AuthorPreview; pinnedPosts: UserPinnedPostsBundle },
    HandledError
  >(`/api/users/posts-data?${query}`, {
    method: 'GET',
    credentials: 'include',
  });
  return response;
}
