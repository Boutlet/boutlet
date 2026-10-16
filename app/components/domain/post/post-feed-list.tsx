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
import { usePostListRefresh } from '~/hooks/use-post-list-refresh';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiText, useUiTranslation } from '~/lib/i18n';
import { uniqueListItems } from '~/lib/lists/infinite-list';
import { getPostBookmarkState } from '~/lib/posts/bookmarks/bookmark-state';
import {
  DiscoveryCursorExpiredError,
  ListScopeChangedError,
} from '~/lib/posts/home-posts.api';
import { type HomePostsPage, type HomePostsScope } from '~/lib/posts/home-posts.types';
import { HOME_POSTS_QUERY } from '~/lib/posts/home-posts.types';
import { postListOptions, refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import {
  mergePinnedPosts,
  type PostListFilters,
  postListKey,
} from '~/lib/posts/post-list';
import type { PostListInitialPage } from '~/lib/posts/post-list-refresh';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { PostFeedLayout } from './post-feed-layout-toggle';

export function PostFeedSkeleton({ layout = 'masonry' }: { layout?: PostFeedLayout }) {
  const ui = useUiTranslation();
  return (
    <div
      role="status"
      aria-label={ui('posts.loadingPosts_7c02a')}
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
      <span className="sr-only">{ui('posts.loadingPosts_d92d7')}</span>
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
  const ui = useUiTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground"
    >
      <p>{ui('posts.weCouldnTLoadPostsPleaseTryAgain_7f9f4')}</p>
      <Button appearance="outline" size="sm" disabled={loading} onClick={retry}>
        {loading ? ui('posts.loading_c7865') : ui('posts.tryAgain_0c767')}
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
  initialPage,
  initialPinnedPage,
  label = uiText('posts.posts_7f99f', {}, scope.language),
  emptyMessage = uiText('posts.noPostsToShowYet_9f63b', {}, scope.language),
  allowPin = true,
}: {
  filters?: PostListFilters;
  pinnedFilters?: PostListFilters;
  initialPage?: PostListInitialPage;
  initialPinnedPage?: PostListInitialPage;
  label?: string;
  emptyMessage?: ReactNode;
  allowPin?: boolean;
  scope: HomePostsScope;
  reload: () => void;
  layout: PostFeedLayout;
}) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, filters),
    // The activation hook uses head fetchedAt, not entity/resource updates.
    staleTime: Infinity,
  });
  const pins = useInfiniteQuery({
    ...postListOptions(client, scope, pinnedFilters ?? filters),
    enabled: !!pinnedFilters,
    staleTime: Infinity,
  });
  usePostListRefresh(scope, filters, initialPage);
  usePostListRefresh(scope, pinnedFilters ?? filters, initialPinnedPage, !!pinnedFilters);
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
    dataRevision: hashKey(items.map((post) => post.id)),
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
      if (getPostFeedPresentation(post) === 'article') {
        return (
          <PostArticleItem
            post={post}
            pinned={pinnedIds.has(post.id)}
            allowPin={allowPin}
            scope={scope}
            language={scope.language}
            filesById={resources.filesById}
            resources={resources}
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
            {ui('posts.weCouldnTLoadPinnedPosts_9fb8c')}
            <Button appearance="ghost" size="sm" onClick={() => void pins.refetch()}>
              {ui('posts.tryAgain_0c767')}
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
            {ui('posts.weCouldnTRefreshTheList_318aa')}{' '}
            <Button appearance="ghost" size="sm" onClick={() => void query.refetch()}>
              {ui('posts.tryAgain_0c767')}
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
              {ui('posts.loadingMorePosts_e8c75')}
            </span>
          ) : query.isFetchNextPageError ? (
            <Button
              appearance="outline"
              size="sm"
              disabled={query.isFetching}
              onClick={() => {
                if (query.error instanceof DiscoveryCursorExpiredError)
                  void query.refetch();
                else void loadMore();
              }}
            >
              {ui('posts.retryLoadingMorePosts_3c8eb')}
            </Button>
          ) : query.hasNextPage ? (
            <Button
              appearance="ghost"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void loadMore()}
            >
              {ui('posts.showMore_dcd42')}
            </Button>
          ) : (
            items.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {ui('posts.youReAllCaughtUp_170e4')}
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
  initialPage?: PostListInitialPage;
  initialPinnedPage?: PostListInitialPage;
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
