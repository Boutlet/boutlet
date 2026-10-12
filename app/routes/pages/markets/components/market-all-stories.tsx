import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { VirtualMasonry } from '~/components/data/virtual-masonry';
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
import { useTabletOrDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import { usePostViews } from '~/lib/posts/views/use-post-views';
import type { News } from '~/lib/warehouse/types/news/news.types';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { MarketError } from './market-controls';
import { MarketNewsItem } from './market-news';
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

type CombinedStory =
  | { id: string; kind: 'post'; publishedAt: string | null; post: SafePost }
  | { id: string; kind: 'news'; publishedAt: string; news: News };

function storyTimestamp(story: CombinedStory) {
  const timestamp = story.publishedAt ? Date.parse(story.publishedAt) : NaN;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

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
  const stories = useMemo<CombinedStory[]>(
    () =>
      [
        ...posts.items.map(
          (post): CombinedStory => ({
            id: `post:${post.id}`,
            kind: 'post',
            publishedAt: post.publishedAt,
            post,
          }),
        ),
        ...news.items.map(
          (item): CombinedStory => ({
            id: `news:${item.id}`,
            kind: 'news',
            publishedAt: item.publishedAt,
            news: item,
          }),
        ),
      ].sort((a, b) => storyTimestamp(b) - storyTimestamp(a)),
    [news.items, posts.items],
  );
  const hasData = Boolean(posts.query.data || news.query.data);
  const pendingWithoutStories =
    stories.length === 0 && (posts.query.isPending || news.query.isPending);
  const hasError = posts.query.isError || news.query.isError;
  const hasNextPage = posts.query.hasNextPage || news.query.hasNextPage;
  const isFetchingNextPage =
    posts.query.isFetchingNextPage || news.query.isFetchingNextPage;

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

  const loadMore = () => {
    const requests: Promise<unknown>[] = [];
    if (posts.query.hasNextPage)
      requests.push(posts.query.fetchNextPage({ cancelRefetch: false }));
    if (news.query.hasNextPage)
      requests.push(news.query.fetchNextPage({ cancelRefetch: false }));
    void Promise.all(requests);
  };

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
            items={stories}
            getItemKey={(story) => story.id}
            scrollElement={scrollElement}
            columns={layout === 'list' ? 1 : undefined}
            minColumnWidth={300}
            maxColumns={3}
            gap={itemGap}
            estimateSize={450}
            overscan={stories.length}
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
        <div className="flex justify-center pt-2">
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            loading={isFetchingNextPage}
            onClick={loadMore}
          >
            {ui('markets.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
