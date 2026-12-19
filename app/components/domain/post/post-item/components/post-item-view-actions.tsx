import type { SafePost } from '~/common/types/data.types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import { usePostViewCount } from '~/lib/posts/views/use-post-views';

import PostItemActions from './post-item-actions';
import PostItemBookmark from './post-item-bookmark';
import type { PostItemContentProps } from './post-item-content';
import PostItemReactions from './post-item-reactions';

/** Both surfaces record impressions, but only the detail footer subscribes to counts. */
export default function PostItemViewActions({
  post,
  language,
  store,
  scope,
  onCommentClick,
  presentation = 'feed',
  className,
}: {
  post: SafePost;
  language: string;
  scope?: HomePostsScope;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  store?: PostViewStore;
  presentation?: PostItemContentProps['presentation'];
  className?: string;
}) {
  const isDetail = presentation === 'article';
  const viewCount = usePostViewCount(
    isDetail ? store : undefined,
    post.id,
    post.viewCount,
  );
  return (
    <PostItemActions
      size={isDetail ? 'lg' : 'sm'}
      post={post}
      language={language}
      viewCount={isDetail ? viewCount : undefined}
      onCommentClick={onCommentClick}
      bookmarkControl={scope ? <PostItemBookmark post={post} scope={scope} /> : undefined}
      reactionControl={
        scope ? <PostItemReactions post={post} scope={scope} /> : undefined
      }
      className={className}
    />
  );
}
