import { HiOutlineChatBubbleOvalLeft } from 'react-icons/hi2';

import { Button } from '~/components/ui/button';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';

interface Props {
  social: ClientSocial;
  onClick: (soc: ClientSocial, refresh: () => void) => void;
  refreshSocial: () => void;
}

export default function FeedComment({ social, onClick, refreshSocial }: Props) {
  return (
    <div className="shrink-0 grow">
      <Button
        size="sm"
        variant="ghost"
        className="w-fit gap-1.5 rounded-xl px-2 text-muted-foreground hover:bg-primary/5 hover:text-primary"
        onClick={(e) => {
          e.stopPropagation();
          onClick(social, refreshSocial);
        }}
      >
        <HiOutlineChatBubbleOvalLeft className="size-5" />
        {social.commentCount > 0 && <p className="text-sm">{social.commentCount}</p>}
      </Button>
    </div>
  );
}
