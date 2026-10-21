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
import { PostFeedError, PostFeedSkeleton } from '~/components/domain/post/post-feed-list';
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
import type { MarketRange } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { useMarketPosts } from './use-market-stories';

type Props = {
  scope: HomePostsScope;
  page: HomePostsPage | null;
  symbol: string;
  range?: MarketRange;
  layout: PostFeedLayout;
  reload: () => void;
};
export function MarketPostFeed(props: Props) {
  const root = useRootLoaderData();
  return (
    <PostCommentsOverlayProvider scope={props.scope} viewer={root?.user ?? null}>
      <PostReactionMenuProvider>
        <MarketPostFeedContent {...props} />
      </PostReactionMenuProvider>
    </PostCommentsOverlayProvider>
  );
}
function MarketPostFeedContent({ scope, page, symbol, range, layout, reload }: Props) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const from = range?.from ?? null;
  const to = range?.to ?? null;
  const { query, queryKey, items, resources } = useMarketPosts({
    scope,
    symbol,
    range,
    initial: page,
  });
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);
  const expanded = usePostFeedView((state) => state.expandedPosts);
  const setExpanded = usePostFeedView((state) => state.setPostExpanded);
  const virtualizerRef = useRef<VirtualMasonryHandle>(null);
  const { fetchNextPage } = query;
  const loadMore = useCallback(
    () => fetchNextPage({ cancelRefetch: false }),
    [fetchNextPage],
  );
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(query.hasNextPage && !query.isFetching && !query.isError),
    loadMore,
    viewportMultiplier: layout === 'masonry' ? 2 : 1.5,
    scopeKey: hashKey(queryKey),
    loadedPageCount: query.data?.pages.length ?? 0,
    itemCount: items.length,
    progressKey: hashKey([
      query.data?.pages.length,
      query.data?.pages[0]?.fetchedAt,
      query.data?.pages.at(-1)?.fetchedAt,
      query.data?.pages.at(-1)?.nextCursor,
    ]),
    boundaryRef: virtualizerRef,
  });
  if (query.error instanceof ListScopeChangedError)
    return <PostFeedError retry={reload} />;
  if (!query.data)
    return query.isError ? (
      <PostFeedError retry={() => void query.refetch()} />
    ) : (
      <PostFeedSkeleton layout={layout} />
    );
  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="rounded-2xl border border-border-subtle px-5 py-14 text-center text-sm text-muted-foreground">
          {ui('markets.noRelatedPosts')}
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
            items={items}
            getItemKey={(post) => post.id}
            scrollElement={scrollElement}
            columns={layout === 'list' ? 1 : undefined}
            minColumnWidth={300}
            maxColumns={3}
            gap={itemGap}
            estimateSize={450}
            overscan={items.length}
            cacheKey={hashKey(['markets', 'posts', scope, symbol, from, to, layout])}
            renderItem={(post) => {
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
              const key = JSON.stringify([scope.viewerId, post.id, post.updatedAt]);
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
                  expanded={expanded.has(key)}
                  onExpandedChange={(value) => setExpanded(key, value)}
                />
              );
            }}
          />
        </div>
      )}
      {query.isError && <PostFeedError retry={() => void query.refetch()} />}
      {query.hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            loading={query.isFetchingNextPage}
            onClick={() => void loadMore()}
            disabled={query.isFetching}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
