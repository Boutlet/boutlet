import { skipToken, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { VirtualMasonry } from '~/components/data/virtual-masonry';
import { useOpenPostComments } from '~/components/domain/post/comments/post-comments-overlay-context';
import { PostArticleItem, PostItem } from '~/components/domain/post/post-item';
import { CURATED_CHANNEL_POST_LIMIT } from '~/lib/channels/curated-channels';
import { LIST_CACHE_TIME } from '~/lib/lists/types';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

export function ChannelPostCollection({
  page,
  scope,
  channelSlug,
}: {
  page: HomePostsPage;
  scope: HomePostsScope;
  channelSlug: string;
}) {
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const rootElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(rootElement);
  const expandedPosts = usePostFeedView((state) => state.expandedPosts);
  const setPostExpanded = usePostFeedView((state) => state.setPostExpanded);
  // Each loader snapshot is a finite list. The shared namespace lets reactions,
  // comments, bookmarks, deletions and author blocks stay in sync across post lists.
  const queryKey = useMemo(
    () =>
      [
        'lists',
        'posts',
        scope,
        {
          channelSlug,
          channelSection: 'popular',
          limit: CURATED_CHANNEL_POST_LIMIT,
          snapshot: page.fetchedAt,
          excludeBlockedUsers: true,
        },
      ] as const,
    [scope, channelSlug, page.fetchedAt],
  );
  const query = useInfiniteQuery({
    queryKey,
    queryFn: skipToken,
    initialPageParam: null as string | null,
    getNextPageParam: () => undefined,
    initialData: () => ({ pages: [page], pageParams: [null] }),
    initialDataUpdatedAt: page.fetchedAt,
    gcTime: LIST_CACHE_TIME,
    staleTime: Infinity,
  });
  const currentPage = query.data?.pages[0] ?? page;
  const resources = currentPage.resources;
  const items = currentPage.items.slice(0, CURATED_CHANNEL_POST_LIMIT);
  const renderPost = (post: SafePost) => {
    const shared = {
      post,
      scope,
      language: scope.language,
      viewStore,
      registerExposure,
      refreshFiles: () => refreshCachedPostFiles(client, scope, post.id),
      onCommentClick: (trigger: HTMLButtonElement) =>
        openComments(post, resources, 'write', trigger),
    };
    if (post.type === 'ARTICLE') {
      return <PostArticleItem {...shared} filesById={resources.filesById} />;
    }
    const expansionKey = JSON.stringify([scope.viewerId, post.id, post.updatedAt]);
    return (
      <PostItem
        {...shared}
        resources={resources}
        expanded={expandedPosts.has(expansionKey)}
        onExpandedChange={(expanded) => setPostExpanded(expansionKey, expanded)}
      />
    );
  };
  if (!items.length) {
    return (
      <p className="rounded-2xl border border-dashed border-border-subtle px-5 py-14 text-center text-sm text-muted-foreground">
        최근 7일 동안 올라온 이야기가 없어요.
      </p>
    );
  }
  return (
    <VirtualMasonry
      items={items}
      getItemKey={(post) => post.id}
      renderItem={renderPost}
      scrollElement={rootElement}
      minColumnWidth={300}
      maxColumns={3}
      gap={16}
      estimateSize={400}
      cacheKey={JSON.stringify(queryKey)}
      aria-label="채널의 인기 포스트"
    />
  );
}
