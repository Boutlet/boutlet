import type { ClientSocial } from '~/common/types/client-data.types';
import { cn } from '~/lib/utils';

import FeedComment from './components/feed-comment';
import FeedReaction from './components/feed-reaction';
import FeedShare from './components/feed-share';

interface Props {
  social: ClientSocial;
  onCommentClick: (social: ClientSocial, refreshSocial: () => void) => void;
  refreshSocial: () => void;
  size?: 'sm' | 'md';
  className?: string;
  innerClassName?: string;
}

export default function FeedActions({
  social,
  onCommentClick,
  refreshSocial,
  size = 'sm',
  className,
  innerClassName,
}: Props) {
  return (
    <div className={cn('flex w-full items-end justify-between gap-2 t:gap-3', className)}>
      <div className={cn('flex grow items-end gap-2 t:gap-3', innerClassName)}>
        {/* 댓글 */}
        <FeedComment
          social={social}
          onClick={onCommentClick}
          refreshSocial={refreshSocial}
          size={size}
        />
        {/* 리액션 */}
        <FeedReaction social={social} refreshSocial={refreshSocial} size={size} />
      </div>
      {/* 공유 */}
      <FeedShare social={social} size={size} />
    </div>
  );
}
