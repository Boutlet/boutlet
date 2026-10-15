import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { usePostListRefresh } from '~/hooks/use-post-list-refresh';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import type { ExplorePostsRequest } from './explore.types';
import { explorePostsFilters, explorePostsOptions } from './explore-posts-cache';

export function useExplorePosts(
  scope: HomePostsScope,
  request: ExplorePostsRequest,
  page: HomePostsPage | null,
) {
  const client = useQueryClient();
  const filters = useMemo(
    () => explorePostsFilters({ category: request.category, section: request.section }),
    [request.category, request.section],
  );
  const query = useInfiniteQuery({
    ...explorePostsOptions(client, scope, request),
    enabled: page !== null,
    initialData: () => (page ? { pages: [page], pageParams: [null] } : undefined),
    initialDataUpdatedAt: page?.fetchedAt,
    staleTime: Infinity,
  });
  usePostListRefresh(scope, filters, page ?? undefined, page !== null);
  return query;
}
