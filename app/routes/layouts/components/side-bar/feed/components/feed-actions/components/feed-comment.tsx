import { AnimateNumber } from 'motion-plus/react';
import { useEffect, useState } from 'react';
import { HiOutlineChatBubbleOvalLeft } from 'react-icons/hi2';

import { Button } from '~/components/ui/button';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useStreamStore } from '~/stores/use-stream-store';

interface Props {
  social: ClientSocial;
  onClick: (soc: ClientSocial, refresh: () => void) => void;
  refreshSocial: () => void;
}

export default function FeedComment({ social, onClick, refreshSocial }: Props) {
  const [commentCount, setCommentCount] = useState(social.commentCount);

  // * 스트림 업데이트 반영
  const streamStore = useStreamStore();
  useEffect(() => {
    if (!streamStore.updatedSocials || !streamStore.updatedSocials[social.id]) return;
    requestAnimationFrame(() => {
      const updatedSocial = streamStore.updatedSocials[social.id];
      setCommentCount(updatedSocial.commentCount);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.updatedSocials]);

  return (
    <div className="shrink-0 grow">
      <Button
        size="sm"
        variant="ghost"
        className="w-fit gap-1.5 rounded-xl px-2 text-xs text-muted-foreground hover:bg-primary/5 hover:text-primary"
        onClick={(e) => {
          e.stopPropagation();
          onClick(social, refreshSocial);
        }}
      >
        <HiOutlineChatBubbleOvalLeft className="size-5" />
        {commentCount > 0 && (
          <AnimateNumber
            className="text-xs tracking-tight text-muted-foreground"
            transition={{
              layout: { duration: 0 },
              opacity: { ease: 'linear' },
              y: { type: 'spring', visualDuration: 0.4, bounce: 0.2 },
            }}
            initial={false}
          >
            {commentCount}
          </AnimateNumber>
        )}
      </Button>
    </div>
  );
}
