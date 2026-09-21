import { hashKey, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useCallback, useMemo, useRef } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import {
  VirtualMasonry,
  type VirtualMasonryHandle,
} from '~/components/data/virtual-masonry';
import { PostCommentsOverlayProvider } from '~/components/domain/post/comments/post-comments-overlay';
import { useOpenPostComments } from '~/components/domain/post/comments/post-comments-overlay-context';
import {
  PostArticleItem,
  PostItem,
  PostReactionMenuProvider,
} from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uniqueListItems } from '~/lib/lists/infinite-list';
import { getPostBookmarkState } from '~/lib/posts/bookmarks/bookmark-state';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { type HomePostsPage, type HomePostsScope } from '~/lib/posts/home-posts.types';
import { HOME_POSTS_QUERY } from '~/lib/posts/home-posts.types';
import { postListOptions, refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import {
  mergePinnedPosts,
  type PostListFilters,
  postListKey,
} from '~/lib/posts/post-list';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { PostFeedLayout } from './post-feed-layout-toggle';

export function PostFeedSkeleton({ layout = 'masonry' }: { layout?: PostFeedLayout }) {
  return (
    <div
      role="status"
      aria-label="포스트 불러오는 중"
      className={cn(
        '@container -mx-4 w-[calc(100%+2rem)] t:mx-auto t:w-full',
        layout === 'list' && 't:max-w-3xl',
      )}
    >
      <div
        className={
          layout === 'masonry'
            ? 'grid grid-cols-1 items-start gap-6 t:gap-4 @min-[616px]:grid-cols-2 @min-[932px]:grid-cols-3'
            : 'flex flex-col gap-6 t:gap-4'
        }
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="space-y-4 border-b border-border-subtle p-5 t:rounded-2xl t:border t:border-border-subtle"
          >
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton
              className={
                layout === 'masonry' && index % 2 === 0 ? 'h-40 w-full' : 'h-24 w-full'
              }
            />
          </div>
        ))}
      </div>
      <span className="sr-only">포스트를 불러오고 있습니다.</span>
    </div>
  );
}

export function PostFeedError({
  retry,
  loading = false,
}: {
  retry: () => void;
  loading?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground"
    >
      <p>포스트를 불러오지 못했습니다. 다시 시도해 주세요.</p>
      <Button appearance="outline" size="sm" disabled={loading} onClick={retry}>
        {loading ? '불러오는 중…' : '다시 시도'}
      </Button>
    </div>
  );
}

/** Mount an idle observer only after the initial stream fails. Retry uses Fastify. */
export function PostFeedInitialError({
  scope,
  reload,
  filters = HOME_POSTS_QUERY,
}: {
  filters?: PostListFilters;
  scope: HomePostsScope;
  reload: () => void;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    enabled: false,
  });
  return (
    <PostFeedError
      retry={
        query.error instanceof ListScopeChangedError
          ? reload
          : () => {
              void query.refetch();
            }
      }
      loading={query.isFetching}
    />
  );
}

function PostFeedListContent({
  scope,
  reload,
  layout,
  filters = HOME_POSTS_QUERY,
  pinnedFilters,
  label = '포스트 목록',
  emptyMessage = '아직 표시할 포스트가 없습니다.',
  allowPin = true,
}: {
  filters?: PostListFilters;
  pinnedFilters?: PostListFilters;
  label?: string;
  emptyMessage?: ReactNode;
  allowPin?: boolean;
  scope: HomePostsScope;
  reload: () => void;
  layout: PostFeedLayout;
}) {
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    refetchOnMount: !!filters.onlyBookmarked,
  });
  const pins = useInfiniteQuery({
    ...postListOptions(client, scope, pinnedFilters ?? filters),
    enabled: !!pinnedFilters,
    refetchOnMount: !!pinnedFilters,
  });
  const pinnedItems = useMemo(
    () => (pinnedFilters && pins.data ? uniqueListItems(pins.data) : []),
    [pinnedFilters, pins.data],
  );
  const pinnedIds = useMemo(
    () => new Set(pinnedItems.map((post) => post.id)),
    [pinnedItems],
  );
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);
  const virtualizerRef = useRef<VirtualMasonryHandle>(null);
  const expandedPosts = usePostFeedView((state) => state.expandedPosts);
  const setPostExpanded = usePostFeedView((state) => state.setPostExpanded);
  const items = useMemo(() => {
    const posts = mergePinnedPosts(
      pinnedItems,
      query.data ? uniqueListItems(query.data) : [],
    );
    // Keep page data for rollback and cursor pagination while hiding removed bookmarks.
    return filters.onlyBookmarked
      ? posts.filter((post) => getPostBookmarkState(post, scope.viewerId).bookmarked)
      : posts;
  }, [query.data, pinnedItems, filters.onlyBookmarked, scope.viewerId]);
  const listRef = useListScrollRestoration({
    queryKey: postListKey(scope, filters),
    ready: Boolean(query.data),
    itemCount: items.length,
    scopeKey: hashKey([scope.viewerId]),
    viewKey: layout,
    virtualizerRef,
  });
  const { fetchNextPage } = query;
  const loadMore = useCallback(
    () => fetchNextPage({ cancelRefetch: false }),
    [fetchNextPage],
  );
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(query.hasNextPage && !query.isFetching && !query.isError),
    loadMore,
  });
  const resources = useMemo(() => {
    const result: HomePostsPage['resources'] = {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    };
    for (const page of [
      ...(query.data?.pages ?? []),
      ...(pinnedFilters ? (pins.data?.pages ?? []) : []),
    ]) {
      for (const key of Object.keys(result) as (keyof typeof result)[])
        Object.assign(result[key], page.resources[key]);
    }
    return result;
  }, [query.data, pinnedFilters, pins.data]);
  const renderPost = useCallback(
    (post: SafePost) => {
      if (post.type === 'ARTICLE') {
        return (
          <PostArticleItem
            post={post}
            pinned={pinnedIds.has(post.id)}
            allowPin={allowPin}
            scope={scope}
            language={scope.language}
            filesById={resources.filesById}
            refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
            viewStore={viewStore}
            registerExposure={registerExposure}
            onCommentClick={(trigger) => openComments(post, resources, 'write', trigger)}
          />
        );
      }
      const expansionKey = JSON.stringify([scope.viewerId, post.id, post.updatedAt]);
      return (
        <PostItem
          post={post}
          pinned={pinnedIds.has(post.id)}
          allowPin={allowPin}
          scope={scope}
          onCommentClick={(trigger) => openComments(post, resources, 'write', trigger)}
          viewStore={viewStore}
          registerExposure={registerExposure}
          language={scope.language}
          resources={resources}
          refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
          expanded={expandedPosts.has(expansionKey)}
          onExpandedChange={(expanded) => setPostExpanded(expansionKey, expanded)}
        />
      );
    },
    [
      client,
      scope,
      resources,
      expandedPosts,
      setPostExpanded,
      viewStore,
      registerExposure,
      openComments,
      pinnedIds,
      allowPin,
    ],
  );
  // Authentication mismatches must not leave protected cached content on screen.
  if (
    query.error instanceof ListScopeChangedError ||
    (pinnedFilters && pins.error instanceof ListScopeChangedError)
  )
    return <PostFeedError retry={reload} />;
  if (!query.data)
    return query.isError ? (
      <PostFeedError
        retry={() => {
          void query.refetch();
        }}
        loading={query.isFetching}
      />
    ) : (
      <PostFeedSkeleton layout={layout} />
    );

  return (
    <PostReactionMenuProvider>
      <div
        ref={listRef}
        className={cn(
          '-mx-4 flex w-[calc(100%+2rem)] flex-col gap-4 t:mx-auto t:w-full',
          layout === 'list' && 't:max-w-3xl',
        )}
        aria-label={label}
      >
        {pinnedFilters && pins.isError && (
          <div role="alert" className="text-sm text-muted-foreground">
            고정 포스트를 불러오지 못했어요.
            <Button appearance="ghost" size="sm" onClick={() => void pins.refetch()}>
              다시 시도
            </Button>
          </div>
        )}
        {items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <VirtualMasonry
            items={items}
            getItemKey={getPostKey}
            renderItem={renderPost}
            scrollElement={scrollElement}
            columns={layout === 'list' ? 1 : undefined}
            minColumnWidth={300}
            maxColumns={3}
            gap={itemGap}
            estimateSize={450}
            virtualizerRef={virtualizerRef}
            cacheKey={hashKey([postListKey(scope, filters), layout])}
          />
        )}
        {query.isRefetchError && (
          <div role="alert" className="text-sm text-muted-foreground">
            목록을 갱신하지 못했습니다.{' '}
            <Button appearance="ghost" size="sm" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        )}
        <div
          ref={sentinelRef}
          className="flex min-h-12 items-center justify-center"
          aria-live="polite"
        >
          {query.isFetchingNextPage ? (
            <span className="text-sm text-muted-foreground">
              포스트를 더 불러오는 중…
            </span>
          ) : query.isFetchNextPageError ? (
            <Button appearance="outline" size="sm" onClick={() => void loadMore()}>
              추가 포스트 다시 불러오기
            </Button>
          ) : query.hasNextPage ? (
            <Button
              appearance="ghost"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void loadMore()}
            >
              더 보기
            </Button>
          ) : (
            items.length > 0 && (
              <span className="text-xs text-muted-foreground">
                모든 포스트를 확인했습니다.
              </span>
            )
          )}
        </div>
      </div>
    </PostReactionMenuProvider>
  );
}

function getPostKey(post: SafePost) {
  return post.id;
}

export default function PostFeedList(props: {
  filters?: PostListFilters;
  pinnedFilters?: PostListFilters;
  label?: string;
  emptyMessage?: ReactNode;
  allowPin?: boolean;
  scope: HomePostsScope;
  reload: () => void;
  layout: PostFeedLayout;
}) {
  const root = useRootLoaderData();
  return (
    <PostCommentsOverlayProvider
      key={JSON.stringify(props.scope)}
      scope={props.scope}
      viewer={root?.user ?? null}
    >
      <PostFeedListContent {...props} />
    </PostCommentsOverlayProvider>
  );
}
