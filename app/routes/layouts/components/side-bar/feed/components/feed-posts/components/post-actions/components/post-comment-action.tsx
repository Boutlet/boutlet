import { AnimateNumber } from 'motion-plus/react';
import { useState } from 'react';
import { HiOutlineChatBubbleOvalLeft } from 'react-icons/hi2';

import type { SafePost } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  post: SafePost;
  onClick: (post: SafePost) => void;
  size?: 'sm' | 'md';
}

export default function PostCommentAction({ post, onClick, size = 'sm' }: Props) {
  const { t } = useRootLoaderData();
  const [commentCount, _setCommentCount] = useState(post.commentCount);

  // * 스트림 업데이트 반영
  // const streamStore = useStreamStore();
  // useEffect(() => {
  //   if (!streamStore.updatedSocials || !streamStore.updatedSocials[social.id]) return;
  //   requestAnimationFrame(() => {
  //     const updatedSocial = streamStore.updatedSocials[social.id];
  //     setCommentCount(updatedSocial.commentCount);
  //   });
  // }, [streamStore.updatedSocials]);

  return (
    <div className="shrink-0 grow">
      <Tooltip>
        <TooltipTrigger
          render={(props) => (
            <Button
              {...props}
              size={size}
              variant="ghost"
              className="w-fit gap-1.5 rounded-xl px-2 text-xs text-muted-foreground hover:bg-primary/5 hover:text-primary"
              onClick={(e) => {
                e.stopPropagation();
                onClick(post);
              }}
            >
              <HiOutlineChatBubbleOvalLeft
                className={cn(size === 'sm' ? 'size-5' : 'size-6')}
              />
              {commentCount > 0 && (
                <AnimateNumber
                  className={cn('text-xs tracking-tight text-muted-foreground', {
                    'text-sm': size === 'md',
                  })}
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
          )}
        />
        <TooltipContent side="bottom">
          {t.sideBar.feed.comments.writeComment}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
