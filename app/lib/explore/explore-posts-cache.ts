import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListKey } from '~/lib/posts/post-list';
import { consumePostListBootstrap } from '~/lib/posts/post-list-refresh';

import type { ExplorePostsRequest } from './explore.types';
import { EXPLORE_ISSUES_LIMIT, EXPLORE_RECRUITMENTS_LIMIT } from './explore-filters';
import { fetchExplorePostsPage } from './explore-posts.api';

/** A dedicated resource shares the feed prefix so blocking/deleting applies here too. */
export const explorePostsFilters = (request: ExplorePostsRequest) => ({
  source: 'explore' as const,
  ...request,
  pageSize:
    request.section === 'issues' ? EXPLORE_ISSUES_LIMIT : EXPLORE_RECRUITMENTS_LIMIT,
  excludeBlockedUsers: true,
});
export const explorePostsKey = (scope: HomePostsScope, request: ExplorePostsRequest) =>
  postListKey(scope, explorePostsFilters(request));

export function explorePostsOptions(
  client: QueryClient,
  scope: HomePostsScope,
  request: ExplorePostsRequest,
) {
  const queryKey = explorePostsKey(scope, request);
  return createInfiniteListOptions<SafePost, HomePostsPage['resources']>({
    queryKey,
    fetchPage: async ({ cursor, signal }) => {
      const generation = getListSession(client).generation;
      const streamed =
        cursor === null
          ? await consumePostListBootstrap(client, queryKey, signal)
          : undefined;
      const page =
        streamed ?? (await fetchExplorePostsPage(scope, request, cursor, signal));
      if (!isListGenerationCurrent(client, generation)) throw new ListScopeChangedError();
      return page;
    },
  });
}
