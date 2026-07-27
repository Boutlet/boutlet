import type { SafePost } from '~/common/types/data.types';
import { cn } from '~/lib/utils';

import PostBookmark from './components/post-bookmark';
import PostCommentAction from './components/post-comment-action';
import PostCurate from './components/post-curate';
import PostReaction from './components/post-reaction';
import PostShare from './components/post-share';

interface Props {
  post: SafePost;
  onCommentClick: (post: SafePost) => void;
  size?: 'sm' | 'md';
  className?: string;
  innerClassName?: string;
}

export default function PostActions({
  post,
  onCommentClick,
  size = 'sm',
  className,
  innerClassName,
}: Props) {
  return (
    <div
      className={cn('flex w-full items-end justify-between gap-2 @md:gap-3', className)}
    >
      <div
        className={cn(
          'flex grow items-end gap-1 @sm:gap-2.5 @md:gap-3.5 @lg:gap-5',
          innerClassName,
        )}
      >
        {/* 댓글 */}
        <PostCommentAction post={post} onClick={onCommentClick} size={size} />
        {/* 리액션 */}
        <PostReaction post={post} size={size} />
      </div>
      <div className="flex items-end gap-1 @sm:gap-2.5 @md:gap-3.5 @lg:gap-5">
        {/* 큐레이트 */}
        {post.accessMode === 'PREMIUM' && <PostCurate post={post} size={size} />}
        {/* 북마크 */}
        <PostBookmark post={post} size={size} />
        {/* 공유 */}
        <PostShare post={post} size={size} />
      </div>
    </div>
  );
}
