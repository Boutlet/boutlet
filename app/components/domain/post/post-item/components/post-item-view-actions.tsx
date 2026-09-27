import type { SafePost } from '~/common/types/data.types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import { usePostViewCount } from '~/lib/posts/views/use-post-views';

import PostItemActions, { type PostItemActionsSize } from './post-item-actions';
import PostItemBookmark from './post-item-bookmark';
import PostItemReactions from './post-item-reactions';

/** Subscribe only the footer, so an impression does not rerender the rich document. */
export default function PostItemViewActions({
  post,
  language,
  store,
  scope,
  onCommentClick,
  size = 'sm',
  className,
}: {
  post: SafePost;
  language: string;
  scope?: HomePostsScope;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  store?: PostViewStore;
  size?: PostItemActionsSize;
  className?: string;
}) {
  const viewCount = usePostViewCount(store, post.id, post.viewCount);
  return (
    <PostItemActions
      size={size}
      post={post}
      language={language}
      viewCount={viewCount}
      onCommentClick={onCommentClick}
      bookmarkControl={scope ? <PostItemBookmark post={post} scope={scope} /> : undefined}
      reactionControl={
        scope ? <PostItemReactions post={post} scope={scope} /> : undefined
      }
      className={className}
    />
  );
}
