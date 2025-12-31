import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { cn } from '~/lib/utils';

import FeedComment from './components/feed-comment';
import FeedReaction from './components/feed-reaction';
import FeedShare from './components/feed-share';

interface Props {
  social: ClientSocial;
  onCommentClick: (social: ClientSocial, refreshSocial: () => void) => void;
  refreshSocial: () => void;
  className?: string;
}

export default function FeedActions({
  social,
  onCommentClick,
  refreshSocial,
  className,
}: Props) {
  return (
    <div className={cn('flex w-full items-end justify-between gap-2 t:gap-3', className)}>
      <div className={cn('flex grow items-end gap-2 t:gap-3')}>
        {/* 댓글 */}
        <FeedComment
          social={social}
          onClick={onCommentClick}
          refreshSocial={refreshSocial}
        />
        {/* 리액션 */}
        <FeedReaction social={social} refreshSocial={refreshSocial} />
      </div>
      {/* 공유 */}
      <FeedShare social={social} />
    </div>
  );
}
