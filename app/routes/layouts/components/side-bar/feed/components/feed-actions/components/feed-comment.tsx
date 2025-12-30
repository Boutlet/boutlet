import { HiOutlineChatBubbleOvalLeft } from 'react-icons/hi2';

import { Button } from '~/components/ui/button';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';

interface Props {
  social: ClientSocial;
  onClick: (soc: ClientSocial) => void;
}

export default function FeedComment({ social, onClick }: Props) {
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      className="gap-1.5 text-muted-foreground hover:bg-primary/5 hover:text-primary"
      onClick={(e) => {
        e.stopPropagation();
        onClick(social);
      }}
    >
      <HiOutlineChatBubbleOvalLeft className="size-5" />
      {social.commentCount > 0 && <p className="text-sm">{social.commentCount}</p>}
    </Button>
  );
}
