import { hashKey, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import {
  VirtualMasonry,
  type VirtualMasonryHandle,
} from '~/components/data/virtual-masonry';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import { uniqueListItems } from '~/lib/lists/infinite-list';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import {
  homePostsKey,
  type HomePostsPage,
  type HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { homePostsOptions, refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { HomeFeedLayout } from './home-feed-toolbar';
import { useHomeFeedView } from './use-home-feed-view';

export function HomePostsSkeleton({ layout = 'masonry' }: { layout?: HomeFeedLayout }) {
  return (
    <div
      role="status"
      aria-label="포스트 불러오는 중"
      className={`@container mx-auto w-full ${layout === 'list' ? 'max-w-3xl' : ''}`}
    >
      <div
        className={
          layout === 'masonry'
            ? 'grid grid-cols-1 items-start gap-4 @min-[616px]:grid-cols-2 @min-[932px]:grid-cols-3'
            : 'flex flex-col gap-4'
        }
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="space-y-4 rounded-2xl border border-border-subtle p-5"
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

export function HomePostsError({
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
export function HomePostsInitialError({
  scope,
  reload,
}: {
  scope: HomePostsScope;
  reload: () => void;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({ ...homePostsOptions(client, scope), enabled: false });
  return (
    <HomePostsError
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

function PostItem({
  post,
  resources,
  refreshFiles,
  expanded,
  onExpandedChange,
}: {
  post: SafePost;
  resources: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const author = post.author;
  const avatarRenderCache = author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | null
    | undefined;
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  return (
    <article className="min-w-0 space-y-4 rounded-2xl border border-border-subtle p-5">
      <div className="flex items-center gap-3">
        <Avatar
          size="sm"
          src={
            avatarRenderCache?.derivatives?.md?.url ||
            avatarRenderCache?.original?.url ||
            undefined
          }
          alt=""
          fallback={
            avatarRenderCache?.original?.blurhash ? (
              <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
            ) : (
              (author?.displayName?.slice(0, 1) ?? '?')
            )
          }
          aria-hidden="true"
        />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">
            {author?.displayName ?? '사용자'}
            <span className="ml-2 font-normal text-muted-foreground">
              {author?.handle ? `@${author.handle}` : ''}
            </span>
          </p>
          {post.channel && (
            <p className="truncate text-xs text-muted-foreground">{post.channel.name}</p>
          )}
        </div>
      </div>
      {post.title && (
        <h2 className="text-lg font-semibold wrap-break-word">{post.title}</h2>
      )}
      {document?.version === 1 && Array.isArray(document.blocks) ? (
        <PostDocumentRenderer
          document={document}
          presentation={{ variant: 'feed' }}
          clamp={{ lines: 7, expanded, onExpandedChange }}
          assets={{
            filesById: resources.filesById,
            codeHtmlsById: resources.codeHtmlsByPostId[post.id],
          }}
          media={{ onRefreshFile: refreshFiles }}
          paywall={{
            byKey: resources.paywallsByPostId[post.id],
            lockedByKey: resources.lockedPaywallsByPostId[post.id],
          }}
        />
      ) : (
        post.previewText && (
          <p className="line-clamp-5 text-sm leading-relaxed">{post.previewText}</p>
        )
      )}
    </article>
  );
}

export default function HomePostsList({
  scope,
  reload,
  layout,
}: {
  scope: HomePostsScope;
  reload: () => void;
  layout: HomeFeedLayout;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery(homePostsOptions(client, scope));
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const virtualizerRef = useRef<VirtualMasonryHandle>(null);
  const expandedPosts = useHomeFeedView((state) => state.expandedPosts);
  const setPostExpanded = useHomeFeedView((state) => state.setPostExpanded);
  const items = useMemo(
    () => (query.data ? uniqueListItems(query.data) : []),
    [query.data],
  );
  const listRef = useListScrollRestoration({
    queryKey: homePostsKey(scope),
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
    for (const page of query.data?.pages ?? []) {
      for (const key of Object.keys(result) as (keyof typeof result)[])
        Object.assign(result[key], page.resources[key]);
    }
    return result;
  }, [query.data]);
  const renderPost = useCallback(
    (post: SafePost) => {
      const expansionKey = JSON.stringify([scope.viewerId, post.id, post.updatedAt]);
      return (
        <PostItem
          post={post}
          resources={resources}
          refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
          expanded={expandedPosts.has(expansionKey)}
          onExpandedChange={(expanded) => setPostExpanded(expansionKey, expanded)}
        />
      );
    },
    [client, scope, resources, expandedPosts, setPostExpanded],
  );
  // Authentication mismatches must not leave protected cached content on screen.
  if (query.error instanceof ListScopeChangedError)
    return <HomePostsError retry={reload} />;
  if (!query.data)
    return query.isError ? (
      <HomePostsError
        retry={() => {
          void query.refetch();
        }}
        loading={query.isFetching}
      />
    ) : (
      <HomePostsSkeleton layout={layout} />
    );

  return (
    <div
      ref={listRef}
      className={`mx-auto flex w-full flex-col gap-4 ${layout === 'list' ? 'max-w-3xl' : ''}`}
      aria-label="홈 포스트 목록"
    >
      {items.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          아직 표시할 포스트가 없습니다.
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
          gap={16}
          estimateSize={450}
          virtualizerRef={virtualizerRef}
          cacheKey={hashKey([homePostsKey(scope), layout])}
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
          <span className="text-sm text-muted-foreground">포스트를 더 불러오는 중…</span>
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
  );
}

function getPostKey(post: SafePost) {
  return post.id;
}
