import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import {
  VirtualMasonry,
  type VirtualMasonryHandle,
} from '~/components/data/virtual-masonry';
import { PostCommentsOverlayProvider } from '~/components/domain/post/comments/post-comments-overlay';
import { useOpenPostComments } from '~/components/domain/post/comments/post-comments-overlay-context';
import type { PostFeedLayout } from '~/components/domain/post/post-feed-layout-toggle';
import { PostFeedSkeleton } from '~/components/domain/post/post-feed-list';
import {
  PostArticleItem,
  PostItem,
  PostReactionMenuProvider,
} from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { MarketError } from './market-controls';
import { MarketNewsItem } from './market-news';
import {
  mergeMarketStories,
  orderMarketStories,
  readMarketStoryOrder,
  rememberMarketStoryOrder,
} from './market-story-order';
import { useMarketNews, useMarketPosts } from './use-market-stories';

type Props = {
  scope: HomePostsScope;
  symbol: string;
  range: MarketRange;
  layout: PostFeedLayout;
  posts: HomePostsPage | null;
  news: MarketStoriesData['news'];
  reload: () => void;
};

export function MarketAllStories(props: Props) {
  const root = useRootLoaderData();
  return (
    <PostCommentsOverlayProvider scope={props.scope} viewer={root?.user ?? null}>
      <PostReactionMenuProvider>
        <MarketAllStoriesContent {...props} />
      </PostReactionMenuProvider>
    </PostCommentsOverlayProvider>
  );
}

function MarketAllStoriesContent({
  scope,
  symbol,
  range,
  layout,
  posts: initialPosts,
  news: initialNews,
  reload,
}: Props) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);
  const expanded = usePostFeedView((state) => state.expandedPosts);
  const setExpanded = usePostFeedView((state) => state.setPostExpanded);
  const from = range.from;
  const to = range.to;
  const posts = useMarketPosts({
    scope,
    symbol,
    range,
    initial: initialPosts,
  });
  const news = useMarketNews({
    scope,
    symbol,
    range,
    initial: initialNews,
  });
  const storyScopeKey = hashKey([posts.queryKey, news.queryKey]);
  const batchStories = useMemo(
    () => mergeMarketStories(posts.query.data?.pages, news.query.data?.pages),
    [posts.query.data, news.query.data],
  );
  const headRevision = hashKey([
    posts.query.data?.pages[0]?.fetchedAt,
    posts.query.data?.pages[0]?.nextCursor,
    news.query.data?.pages[0]?.cursor,
    news.query.data?.pages[0]?.items.map((item) => item.id),
  ]);
  const waitingForBatch = posts.query.isFetchingNextPage || news.query.isFetchingNextPage;
  const [mountedOrder, setMountedOrder] = useState<{
    scopeKey: string;
    headRevision: string;
    ids: readonly string[];
  } | null>(null);
  const existingOrder =
    mountedOrder?.scopeKey === storyScopeKey && mountedOrder.headRevision === headRevision
      ? mountedOrder.ids
      : readMarketStoryOrder(client, storyScopeKey, headRevision);
  const stories = useMemo(
    () => orderMarketStories(batchStories, existingOrder, waitingForBatch),
    [batchStories, existingOrder, waitingForBatch],
  );
  // Keep the mounted order in React state as well as the bounded back cache.
  // This conditional adjustment commits before children, avoiding a visible
  // reorder if the user resumes an already mounted list after its cache TTL.
  if (
    !waitingForBatch &&
    (mountedOrder?.scopeKey !== storyScopeKey ||
      mountedOrder.headRevision !== headRevision ||
      mountedOrder.ids.length !== stories.length ||
      stories.some((story, index) => story.id !== mountedOrder.ids[index]))
  )
    setMountedOrder({
      scopeKey: storyScopeKey,
      headRevision,
      ids: stories.map((story) => story.id),
    });
  useEffect(() => {
    // Posts and news can finish at different times or fail independently. Commit
    // their discovered IDs together after the batch settles, then keep that order
    // on retry, tab changes, and back navigation even with unequal page counts.
    if (!waitingForBatch)
      rememberMarketStoryOrder(client, storyScopeKey, headRevision, stories);
  }, [client, waitingForBatch, storyScopeKey, headRevision, stories]);
  const hasData = Boolean(posts.query.data || news.query.data);
  const pendingWithoutStories =
    stories.length === 0 && (posts.query.isPending || news.query.isPending);
  const hasError = posts.query.isError || news.query.isError;
  const hasNextPage = posts.query.hasNextPage || news.query.hasNextPage;
  const isFetchingNextPage =
    posts.query.isFetchingNextPage || news.query.isFetchingNextPage;

  const virtualizerRef = useRef<VirtualMasonryHandle>(null);
  const {
    hasNextPage: postsHaveNextPage,
    isFetching: postsFetching,
    fetchNextPage: fetchNextPosts,
  } = posts.query;
  const {
    hasNextPage: newsHaveNextPage,
    isFetching: newsFetching,
    fetchNextPage: fetchNextNews,
  } = news.query;
  const loadMore = useCallback(async () => {
    const requests = [];
    if (postsHaveNextPage && !postsFetching)
      requests.push(fetchNextPosts({ cancelRefetch: false }));
    if (newsHaveNextPage && !newsFetching)
      requests.push(fetchNextNews({ cancelRefetch: false }));
    const results = await Promise.all(requests);
    // React Query resolves failed fetches by default; expose partial failure to
    // the automatic loader so it never retries a failed source in a loop.
    return { isError: results.some((result) => result.isError) };
  }, [
    postsHaveNextPage,
    postsFetching,
    fetchNextPosts,
    newsHaveNextPage,
    newsFetching,
    fetchNextNews,
  ]);
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(
      hasNextPage && !posts.query.isFetching && !news.query.isFetching && !hasError,
    ),
    loadMore,
    viewportMultiplier: layout === 'masonry' ? 2 : 1.5,
    scopeKey: storyScopeKey,
    loadedPageCount:
      (posts.query.data?.pages.length ?? 0) + (news.query.data?.pages.length ?? 0),
    itemCount: stories.length,
    progressKey: hashKey([
      posts.query.data?.pages.length,
      posts.query.data?.pages[0]?.fetchedAt,
      posts.query.data?.pages.at(-1)?.fetchedAt,
      posts.query.data?.pages.at(-1)?.nextCursor,
      news.query.data?.pages.length,
      news.query.data?.pages[0]?.cursor,
      news.query.data?.pages.at(-1)?.cursor,
      news.query.dataUpdatedAt,
    ]),
    boundaryRef: virtualizerRef,
  });

  if (posts.query.error instanceof ListScopeChangedError)
    return <MarketError retry={reload} />;
  if (!hasData)
    return hasError ? (
      <MarketError
        retry={() => void Promise.all([posts.query.refetch(), news.query.refetch()])}
      />
    ) : (
      <PostFeedSkeleton layout={layout} />
    );
  if (pendingWithoutStories) return <PostFeedSkeleton layout={layout} />;

  return (
    <div className="space-y-4">
      {stories.length === 0 ? (
        <p className="rounded-2xl border border-border-subtle px-5 py-14 text-center text-sm text-muted-foreground">
          {ui('markets.noStories')}
        </p>
      ) : (
        <div
          className={cn(
            '-mx-4 flex w-[calc(100%+2rem)] flex-col gap-4 t:mx-auto t:w-full',
            layout === 'list' && 't:max-w-3xl',
          )}
        >
          <VirtualMasonry
            virtualizerRef={virtualizerRef}
            items={stories}
            getItemKey={(story) => story.id}
            scrollElement={scrollElement}
            columns={layout === 'list' ? 1 : undefined}
            minColumnWidth={300}
            maxColumns={3}
            gap={itemGap}
            estimateSize={450}
            cacheKey={hashKey(['markets', 'stories', scope, symbol, from, to, layout])}
            renderItem={(story) => {
              if (story.kind === 'news')
                return (
                  <MarketNewsItem
                    item={story.news}
                    language={scope.language}
                    layout={layout}
                  />
                );
              const post = story.post;
              const props = {
                post,
                scope,
                language: scope.language,
                allowPin: false,
                viewStore,
                registerExposure,
                refreshFiles: () => refreshCachedPostFiles(client, scope, post.id),
                onCommentClick: (trigger: HTMLButtonElement) =>
                  openComments(post, posts.resources, 'write', trigger),
              };
              const expansionKey = JSON.stringify([
                scope.viewerId,
                post.id,
                post.updatedAt,
              ]);
              return getPostFeedPresentation(post) === 'article' ? (
                <PostArticleItem
                  {...props}
                  filesById={posts.resources.filesById}
                  resources={posts.resources}
                />
              ) : (
                <PostItem
                  {...props}
                  resources={posts.resources}
                  expanded={expanded.has(expansionKey)}
                  onExpandedChange={(value) => setExpanded(expansionKey, value)}
                />
              );
            }}
          />
        </div>
      )}
      {hasError && (
        <MarketError
          retry={() => void Promise.all([posts.query.refetch(), news.query.refetch()])}
        />
      )}
      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            loading={isFetchingNextPage}
            disabled={posts.query.isFetching || news.query.isFetching}
            onClick={() => void loadMore()}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
