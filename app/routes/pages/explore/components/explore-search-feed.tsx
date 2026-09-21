import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import PostFeedList from '~/components/domain/post/post-feed-list';
import type { ExploreData } from '~/lib/explore/explore.types';
import { useUiTranslation } from '~/lib/i18n';
import { postListOptions } from '~/lib/posts/home-posts-cache';

type ExploreSearchFeedProps = {
  data: Extract<ExploreData, { mode: 'search' }>;
  layout: PostFeedLayout;
  reload: () => void;
};

/** Seed the same paginated query used by the shared home feed and its mutations. */
export function ExploreSearchFeed({ data, layout, reload }: ExploreSearchFeedProps) {
  const ui = useUiTranslation();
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
      label={ui('explore.postSearchResultsForValue_ba60e', { p0: keyword })}
      emptyMessage={
        <>
          <span className="block">{ui('explore.noSearchResults', { keyword })}</span>
          <span className="mt-1 block">{ui('explore.tryAnotherSearchTerm_fdaef')}</span>
        </>
      }
    />
  );
}
