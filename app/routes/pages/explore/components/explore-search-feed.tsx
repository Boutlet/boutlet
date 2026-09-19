import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import PostFeedList from '~/components/domain/post/post-feed-list';
import type { ExploreData } from '~/lib/explore/explore.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';

type ExploreSearchFeedProps = {
  data: Extract<ExploreData, { mode: 'search' }>;
  layout: PostFeedLayout;
  reload: () => void;
};

/** Seed the same paginated query used by the shared home feed and its mutations. */
export function ExploreSearchFeed({ data, layout, reload }: ExploreSearchFeedProps) {
  const { scope, query: keyword, filters, posts } = data;
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    initialData: posts ? { pages: [posts], pageParams: [null] } : undefined,
    initialDataUpdatedAt: posts?.fetchedAt,
    // PostFeedList owns fetching, retries and pagination. This observer seeds SSR data.
    enabled: false,
  });
  const refreshedSource = useRef<number | null>(null);
  const { dataUpdatedAt, refetch } = query;
  useEffect(() => {
    if (!posts || refreshedSource.current === posts.fetchedAt) return;
    refreshedSource.current = posts.fetchedAt;
    // Preserve existing pages and optimistic mutations while refreshing a revisited search.
    if (dataUpdatedAt < posts.fetchedAt) void refetch({ cancelRefetch: false });
  }, [posts, dataUpdatedAt, refetch]);

  return (
    <PostFeedList
      scope={scope}
      filters={filters}
      layout={layout}
      reload={reload}
      label={`“${keyword}” 포스트 검색 결과`}
      emptyMessage={
        <>
          <span className="block">“{keyword}” 검색 결과가 없어요.</span>
          <span className="mt-1 block">다른 검색어로 다시 찾아보세요.</span>
        </>
      }
    />
  );
}
