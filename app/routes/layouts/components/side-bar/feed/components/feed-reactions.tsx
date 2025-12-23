import { FiPaperclip } from 'react-icons/fi';
import { HiOutlineChatBubbleOvalLeft } from 'react-icons/hi2';
import { MdOutlineAddReaction } from 'react-icons/md';
import { RiShare2Line } from 'react-icons/ri';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useClipboard from '~/hooks/use-clipboard';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts, cn } from '~/lib/utils';

interface Props {
  social: ClientSocial;
  className?: string;
}

export default function FeedReactions({ social, className }: Props) {
  return (
    <div className={cn('flex w-full justify-between', className)}>
      <div className={cn('grid grow grid-cols-4 gap-x-8')}>
        {/* 댓글 */}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <HiOutlineChatBubbleOvalLeft className="size-5" />
          {social.commentCount > 0 && <p className="text-sm">{social.commentCount}</p>}
        </div>
        {/* 리액션 */}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <MdOutlineAddReaction className="size-4.5" />
        </div>
      </div>
      {/* 공유 */}
      <FeedShareButton social={social} />
    </div>
  );
}

// * 공유 버튼
const FeedShareButton = ({ social }: { social: ClientSocial }) => {
  const { t } = useRootLoaderData();
  const { copy } = useClipboard();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            {...props}
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground"
          >
            <RiShare2Line className="size-4.5" />
          </Button>
        )}
        onClick={(e) => e.stopPropagation()}
      />
      <DropdownMenuContent
        onClick={(e) => {
          e.stopPropagation();
          copy(`${window.location.href}&feed=${bts(social._id)}`);
        }}
      >
        <DropdownMenuItem>
          <FiPaperclip />
          {t.sideBar.feed.reactions.copyLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
