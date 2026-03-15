import type { SafePost } from '~/common/types/data.types';
import { cn } from '~/lib/utils';

import PostCommentAction from './components/post-comment-action';
import PostReaction from './components/post-reaction';
import PostShare from './components/post-share';

interface Props {
  post: SafePost;
  onCommentClick: (post: SafePost) => void;
  refreshPost?: () => void;
  size?: 'sm' | 'md';
  className?: string;
  innerClassName?: string;
}

export default function PostActions({
  post,
  onCommentClick,
  refreshPost,
  size = 'sm',
  className,
  innerClassName,
}: Props) {
  return (
    <div className={cn('flex w-full items-end justify-between gap-2 t:gap-3', className)}>
      <div className={cn('flex grow items-end gap-2 t:gap-3', innerClassName)}>
        {/* 댓글 */}
        <PostCommentAction post={post} onClick={onCommentClick} size={size} />
        {/* 리액션 */}
        <PostReaction post={post} refreshPost={refreshPost} size={size} />
      </div>
      {/* 공유 */}
      <PostShare post={post} size={size} />
    </div>
  );
}
