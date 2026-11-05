import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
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
import { MarketResourceError } from '~/lib/markets/market-request';
import {
  MARKET_MIXED_VERSION,
  type MarketMixedPage,
} from '~/lib/markets/mixed-feed.types';
import type { MarketRange } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { MarketError } from './market-controls';
import { MarketNewsItem } from './market-news';
import { useMarketAllStories } from './use-market-stories';

type Props = {
  scope: HomePostsScope;
  symbol: string;
  range: MarketRange;
  layout: PostFeedLayout;
  initial: MarketMixedPage | null;
  initialCursor?: string | null;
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
  initial,
  initialCursor,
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
  const mixed = useMarketAllStories({ scope, symbol, range, initial, initialCursor });
  const { query, items: stories, resources } = mixed;
  const storyScopeKey = hashKey(mixed.queryKey);
  const expired =
    query.error instanceof MarketResourceError && query.error.status === 409;
  const hasError = query.isError;
  const hasNextPage = query.hasNextPage && !expired;
  const virtualizerRef = useRef<VirtualMasonryHandle>(null);
  const { isFetching, fetchNextPage } = query;
  const loadMore = useCallback(async () => {
    if (!hasNextPage || isFetching) return { isError: false };
    const result = await fetchNextPage({ cancelRefetch: false });
    return { isError: result.isError };
  }, [hasNextPage, isFetching, fetchNextPage]);
  const retry = () => {
    if (expired) void mixed.restart();
    else if (query.isFetchNextPageError) void loadMore();
    else void query.refetch();
  };
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(hasNextPage && !isFetching && !hasError),
    loadMore,
    viewportMultiplier: layout === 'masonry' ? 2 : 1.5,
    scopeKey: storyScopeKey,
    loadedPageCount: query.data?.pages.length ?? 0,
    itemCount: stories.length,
    progressKey: hashKey([
      query.data?.pages.length,
      query.data?.pages[0]?.snapshotId,
      query.data?.pages.at(-1)?.nextCursor,
    ]),
    boundaryRef: virtualizerRef,
  });

  if (query.error instanceof ListScopeChangedError) return <MarketError retry={reload} />;
  if (!query.data)
    return hasError ? (
      <MarketError retry={retry} />
    ) : (
      <PostFeedSkeleton layout={layout} />
    );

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
            cacheKey={hashKey([
              'markets',
              'stories',
              MARKET_MIXED_VERSION,
              scope,
              symbol,
              from,
              to,
              layout,
              query.data.pages[0]?.snapshotId,
            ])}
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
                  openComments(post, resources, 'write', trigger),
              };
              const expansionKey = JSON.stringify([
                scope.viewerId,
                post.id,
                post.updatedAt,
              ]);
              return getPostFeedPresentation(post) === 'article' ? (
                <PostArticleItem
                  {...props}
                  filesById={resources.filesById}
                  resources={resources}
                />
              ) : (
                <PostItem
                  {...props}
                  resources={resources}
                  expanded={expanded.has(expansionKey)}
                  onExpandedChange={(value) => setExpanded(expansionKey, value)}
                />
              );
            }}
          />
        </div>
      )}
      {hasError && <MarketError retry={retry} />}
      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            loading={query.isFetchingNextPage}
            disabled={isFetching}
            onClick={() => void loadMore()}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
