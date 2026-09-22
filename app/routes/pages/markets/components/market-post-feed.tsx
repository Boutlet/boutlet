import { hashKey, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { VirtualMasonry } from '~/components/data/virtual-masonry';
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
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { createInfiniteListOptions, uniqueListItems } from '~/lib/lists/infinite-list';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { requestMarketResource } from '~/lib/markets/market-request';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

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
function MarketPostFeedContent({
  scope,
  page,
  symbol,
  range,
  layout,
  reload,
}: Props) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const itemGap = useTabletOrDesktopQuery() ? 16 : 24;
  const from = range?.from ?? null;
  const to = range?.to ?? null;
  const query = useInfiniteQuery({
    ...createInfiniteListOptions<SafePost, HomePostsPage['resources']>({
      queryKey: [
        'lists',
        'posts',
        scope,
        {
          market: true,
          relatedAssets: [symbol],
          from,
          to,
          excludeBlockedUsers: true,
        },
      ],
      fetchPage: async ({ cursor, signal }) => {
        const generation = getListSession(client).generation;
        const params = new URLSearchParams({ tab: 'posts' });
        if (from !== null && to !== null) {
          params.set('from', String(from));
          params.set('to', String(to));
        }
        if (cursor) params.set('postsCursor', cursor);
        const data = await requestMarketResource<
          Pick<MarketStoriesData, 'scope' | 'posts' | 'errors'>
        >(
          `/resources/markets/${encodeURIComponent(symbol)}/stories`,
          params,
          signal,
          scope,
        );
        if (!isListGenerationCurrent(client, generation))
          throw new ListScopeChangedError();
        if (data.errors.posts || !data.posts) throw new Error('Market posts unavailable');
        return data.posts;
      },
    }),
    initialData: page ? { pages: [page], pageParams: [null] } : undefined,
    initialDataUpdatedAt: page?.fetchedAt,
  });
  const items = useMemo(
    () => (query.data ? uniqueListItems(query.data) : []),
    [query.data],
  );
  const resources = useMemo(() => {
    const merged: HomePostsPage['resources'] = {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    };
    for (const item of query.data?.pages ?? [])
      for (const key of Object.keys(merged) as (keyof typeof merged)[])
        Object.assign(merged[key], item.resources[key]);
    return merged;
  }, [query.data]);
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);
  const expanded = usePostFeedView((state) => state.expandedPosts);
  const setExpanded = usePostFeedView((state) => state.setPostExpanded);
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
              return post.type === 'ARTICLE' ? (
                <PostArticleItem {...props} filesById={resources.filesById} />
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
        <div className="flex justify-center pt-2">
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
