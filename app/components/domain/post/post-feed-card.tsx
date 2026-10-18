import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { OpenPostComments } from '~/components/domain/post/comments/post-comments-overlay-context';
import { PostArticleItem, PostItem } from '~/components/domain/post/post-item';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';
import { usePostFeedView } from '~/stores/use-post-feed-view';

export type PostFeedCardProps = {
  post: SafePost;
  pinned: boolean;
  allowPin: boolean;
  scope: HomePostsScope;
  resources: HomePostsResources;
  viewStore: PostViewStore;
  registerExposure: RegisterPostExposure;
  openComments: OpenPostComments;
};

export function getPostExpansionKey(
  viewerId: HomePostsScope['viewerId'],
  post: Pick<SafePost, 'id' | 'updatedAt'>,
) {
  return JSON.stringify([viewerId, post.id, post.updatedAt]);
}

/** Subscribe to one card so expanding it does not invalidate the feed's renderItem. */
function ExpandablePostFeedCard(
  props: Omit<PostFeedCardProps, 'openComments'> & {
    onCommentClick: (trigger: HTMLButtonElement) => void;
    refreshFiles: () => Promise<void>;
  },
) {
  const { post, scope, onCommentClick, refreshFiles, ...cardProps } = props;
  const expansionKey = getPostExpansionKey(scope.viewerId, post);
  const expanded = usePostFeedView((state) => state.expandedPosts.has(expansionKey));
  const setPostExpanded = usePostFeedView((state) => state.setPostExpanded);
  const onExpandedChange = useCallback(
    (value: boolean) => setPostExpanded(expansionKey, value),
    [expansionKey, setPostExpanded],
  );
  return (
    <PostItem
      {...cardProps}
      post={post}
      scope={scope}
      language={scope.language}
      onCommentClick={onCommentClick}
      refreshFiles={refreshFiles}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
    />
  );
}

/** Range updates create cheap elements; unchanged rich cards retain their render. */
export const PostFeedCard = memo(function PostFeedCard({
  post,
  scope,
  resources,
  openComments,
  ...cardProps
}: PostFeedCardProps) {
  const client = useQueryClient();
  const refreshFiles = useCallback(
    () => refreshCachedPostFiles(client, scope, post.id),
    [client, scope, post.id],
  );
  const onCommentClick = useCallback(
    (trigger: HTMLButtonElement) => openComments(post, resources, 'write', trigger),
    [openComments, post, resources],
  );
  // Keep normal prop comparison: entity/access/resource changes must reach cards,
  // including refreshed signatures and the current comments-overlay payload.
  if (getPostFeedPresentation(post) === 'article')
    return (
      <PostArticleItem
        {...cardProps}
        post={post}
        scope={scope}
        language={scope.language}
        filesById={resources.filesById}
        resources={resources}
        refreshFiles={refreshFiles}
        onCommentClick={onCommentClick}
      />
    );
  return (
    <ExpandablePostFeedCard
      {...cardProps}
      post={post}
      scope={scope}
      resources={resources}
      refreshFiles={refreshFiles}
      onCommentClick={onCommentClick}
    />
  );
});
