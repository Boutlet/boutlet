import { MdOutlineAddReaction } from 'react-icons/md';

import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { cn } from '~/lib/utils';

import FeedComment from './components/feed-comment';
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
    <div className={cn('flex w-full justify-between', className)}>
      <div className={cn('grid grow grid-cols-4 gap-x-8')}>
        {/* 댓글 */}
        <FeedComment
          social={social}
          onClick={onCommentClick}
          refreshSocial={refreshSocial}
        />
        {/* 리액션 */}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <MdOutlineAddReaction className="size-4.5" />
        </div>
      </div>
      {/* 공유 */}
      <FeedShare social={social} />
    </div>
  );
}
