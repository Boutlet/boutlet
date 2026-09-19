import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import { PostCommentsOverlayProvider } from '~/components/domain/post/comments/post-comments-overlay';
import { useOpenPostComments } from '~/components/domain/post/comments/post-comments-overlay-context';
import { PostFeedError } from '~/components/domain/post/post-feed-list';
import {
  PostArticleItem,
  PostItem,
  PostReactionMenuProvider,
} from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ExploreDiscovery } from '~/lib/explore/explore.types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions, refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import {
  type RegisterPostExposure,
  usePostViews,
} from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

type ExploreDiscoveryFeedProps = {
  discoveries: ExploreDiscovery[];
  scope: HomePostsScope;
  reload: () => void;
};

function DiscoveryCard({
  discovery,
  scope,
  reload,
  viewStore,
  registerExposure,
}: {
  discovery: ExploreDiscovery;
  scope: HomePostsScope;
  reload: () => void;
  viewStore: PostViewStore;
  registerExposure: RegisterPostExposure;
}) {
  const client = useQueryClient();
  const openComments = useOpenPostComments();
  const expandedPosts = usePostFeedView((state) => state.expandedPosts);
  const setPostExpanded = usePostFeedView((state) => state.setPostExpanded);
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, discovery.filters),
    initialData: { pages: [discovery.page], pageParams: [null] },
    initialDataUpdatedAt: discovery.page.fetchedAt,
  });
  const refreshedSource = useRef<number | null>(null);
  const { dataUpdatedAt, refetch } = query;

  useEffect(() => {
    if (refreshedSource.current === discovery.page.fetchedAt) return;
    refreshedSource.current = discovery.page.fetchedAt;
    // Loader revalidation must refresh an existing cache without replacing optimistic edits.
    if (dataUpdatedAt < discovery.page.fetchedAt) void refetch({ cancelRefetch: false });
  }, [discovery.page.fetchedAt, dataUpdatedAt, refetch]);

  if (query.error instanceof ListScopeChangedError)
    return (
      <div role="listitem" className="mb-4 break-inside-avoid">
        <PostFeedError retry={reload} />
      </div>
    );

  const page = query.data.pages[0];
  const post = page?.items[0];
  // Removed or blocked posts must not fall back to the original loader payload.
  if (!post) return null;
  const expansionKey = JSON.stringify([scope.viewerId, post.id, post.updatedAt]);
  const refreshFiles = () => refreshCachedPostFiles(client, scope, post.id);
  const onCommentClick = (trigger: HTMLButtonElement) =>
    openComments(post, page.resources, 'write', trigger);

  return (
    <div
      role="listitem"
      className="mb-4 min-w-0 break-inside-avoid overflow-hidden rounded-2xl border border-border-subtle bg-surface-raised [&>article]:rounded-none [&>article]:border-0 [&>article]:bg-transparent [&>article]:pt-0"
    >
      <h3 className="px-5 pt-4 pb-3 text-sm font-medium text-brand-text">
        <Link
          to={`/channels/${discovery.channel.slug}`}
          className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {discovery.channel.name}
        </Link>
      </h3>
      {post.type === 'ARTICLE' ? (
        <PostArticleItem
          post={post}
          scope={scope}
          language={scope.language}
          filesById={page.resources.filesById}
          refreshFiles={refreshFiles}
          viewStore={viewStore}
          registerExposure={registerExposure}
          onCommentClick={onCommentClick}
        />
      ) : (
        <PostItem
          post={post}
          scope={scope}
          language={scope.language}
          resources={page.resources}
          refreshFiles={refreshFiles}
          viewStore={viewStore}
          registerExposure={registerExposure}
          onCommentClick={onCommentClick}
          expanded={expandedPosts.has(expansionKey)}
          onExpandedChange={(expanded) => setPostExpanded(expansionKey, expanded)}
        />
      )}
      {query.isRefetchError && (
        <div role="alert" className="px-5 pb-4 text-xs text-muted-foreground">
          글을 갱신하지 못했어요.
          <Button
            appearance="ghost"
            size="sm"
            loading={query.isFetching}
            onClick={() => void refetch()}
          >
            다시 시도
          </Button>
        </div>
      )}
    </div>
  );
}

function DiscoveryFeedContent({ discoveries, scope, reload }: ExploreDiscoveryFeedProps) {
  const scrollElement = useRootScrollStore((state) => state.rootEl);
  const { viewStore, registerExposure } = usePostViews(scrollElement);

  if (discoveries.length === 0)
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        아직 발견한 글이 없어요.
      </p>
    );

  return (
    <PostReactionMenuProvider>
      <div role="list" aria-label="채널별 대표 글" className="@container w-full">
        <div className="columns-1 gap-4 @min-[616px]:columns-2 @min-[932px]:columns-3">
          {discoveries.slice(0, 6).map((discovery) => (
            <DiscoveryCard
              key={discovery.channel.id}
              discovery={discovery}
              scope={scope}
              reload={reload}
              viewStore={viewStore}
              registerExposure={registerExposure}
            />
          ))}
        </div>
      </div>
    </PostReactionMenuProvider>
  );
}

/** A bounded selection shares feed behavior and caches without infinite pagination. */
export function ExploreDiscoveryFeed(props: ExploreDiscoveryFeedProps) {
  const root = useRootLoaderData();
  return (
    <PostCommentsOverlayProvider
      key={JSON.stringify(props.scope)}
      scope={props.scope}
      viewer={root?.user ?? null}
    >
      <DiscoveryFeedContent {...props} />
    </PostCommentsOverlayProvider>
  );
}
