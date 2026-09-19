import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { type RefObject } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { PostSidePanelList } from '~/components/domain/post/post-side-panel-list';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import {
  AUTHOR_POSTS_LIMIT,
  authorOtherPostsFilter,
  RELATED_POSTS_LIMIT,
  relatedPostsFilter,
  selectOtherPosts,
} from '~/lib/posts/post-side-panel';
import { PageSidePanel } from '~/routes/layouts/components/side-panel/side-panel-context';

import { PostTableOfContents } from './post-table-of-contents';

type RecommendationProps = {
  post: SafePost;
  scope: HomePostsScope;
  enabled: boolean;
};

export function PostSidePanel({
  post,
  scope,
  resources,
  contentRef,
}: {
  post: SafePost;
  scope: HomePostsScope;
  resources: HomePostsResources;
  contentRef: RefObject<HTMLDivElement | null>;
}) {
  const desktop = useDesktopQuery();
  return (
    <PageSidePanel>
      <div className="space-y-12 pt-12">
        <PostTableOfContents
          post={post}
          paywallsByKey={resources.paywallsByPostId[post.id]}
          contentRef={contentRef}
        />
        {post.channelId ? (
          <ChannelRecommendations
            post={post}
            scope={scope}
            channelId={post.channelId}
            enabled={desktop}
          />
        ) : (
          <AuthorRecommendations post={post} scope={scope} enabled={desktop} />
        )}
      </div>
    </PageSidePanel>
  );
}

function ChannelRecommendations({
  post,
  scope,
  channelId,
  enabled,
}: RecommendationProps & { channelId: string }) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, relatedPostsFilter(channelId)),
    enabled,
  });
  const page = query.data?.pages[0];
  if (!page || query.error instanceof ListScopeChangedError) return null;
  const posts = selectOtherPosts(page.items, post.id, RELATED_POSTS_LIMIT);
  if (posts.length > 0)
    return (
      <PostSidePanelList
        title="함께 읽으면 좋은 글"
        posts={posts}
        scope={scope}
        resources={page.resources}
      />
    );
  // Only fall back after an empty successful result, not a failed channel request.
  return query.isSuccess ? (
    <AuthorRecommendations post={post} scope={scope} enabled={enabled} />
  ) : null;
}

function AuthorRecommendations(props: RecommendationProps) {
  if (!props.post.authorId) return null;
  return <AuthorPosts {...props} authorId={props.post.authorId} />;
}

function AuthorPosts({
  post,
  scope,
  authorId,
  enabled,
}: RecommendationProps & { authorId: string }) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, authorOtherPostsFilter(authorId)),
    enabled,
  });
  const page = query.data?.pages[0];
  if (!page || query.error instanceof ListScopeChangedError) return null;
  const posts = selectOtherPosts(page.items, post.id, AUTHOR_POSTS_LIMIT);
  if (posts.length === 0) return null;
  return (
    <PostSidePanelList
      title="작성자의 다른 글"
      posts={posts}
      scope={scope}
      resources={page.resources}
    />
  );
}
