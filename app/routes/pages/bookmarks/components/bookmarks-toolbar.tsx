import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import { PostFeedToolbar } from '~/components/domain/post/post-feed-toolbar';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import { BOOKMARK_POSTS_FILTER } from '~/lib/posts/post-list';

type BookmarksToolbarProps = {
  scope: HomePostsScope;
  layout: PostFeedLayout;
  onLayoutChange: (layout: PostFeedLayout) => void;
};

export function BookmarksToolbar({ scope, ...props }: BookmarksToolbarProps) {
  const client = useQueryClient();
  // Observe the existing list cache: SSR, pagination and bookmark changes all refresh it.
  const { data: totalCount } = useInfiniteQuery({
    ...postListOptions(client, scope, BOOKMARK_POSTS_FILTER),
    enabled: false,
    select: (data) => data.pages[0]?.totalCount,
  });
  return (
    <PostFeedToolbar
      {...props}
      label={
        <span className="inline-flex items-center gap-1">
          북마크
          {totalCount === undefined ? (
            <>
              <Skeleton
                aria-hidden="true"
                className="inline-block h-4 w-8"
                motion="none"
              />
              <span className="sr-only">개수 불러오는 중</span>
            </>
          ) : (
            <span>{totalCount.toLocaleString(scope.language)}개</span>
          )}
        </span>
      }
    />
  );
}
