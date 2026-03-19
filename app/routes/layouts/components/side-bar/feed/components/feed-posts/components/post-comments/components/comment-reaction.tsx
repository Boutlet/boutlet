import { useState } from 'react';
import { MdOutlineAddReaction } from 'react-icons/md';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { REACTION_KINDS } from '../../post-actions/data/reactions';

interface Props {
  onCommentReaction: (reactionKind: string) => void;
  size?: 'sm' | 'md';
}

export default function CommentReaction({ onCommentReaction, size = 'sm' }: Props) {
  return (
    <div className="flex shrink grow-8">
      <div className="flex flex-wrap gap-1 rounded-lg px-1">
        <ReactionEmoji onReaction={onCommentReaction} size={size} />
      </div>
    </div>
  );
}

function ReactionEmoji({
  onReaction,
  size,
}: {
  onReaction: (reactionKind: string) => void;
  size: 'sm' | 'md';
}) {
  const { t } = useRootLoaderData();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        closeDelay={0}
        render={(props) => (
          <Tooltip>
            <TooltipTrigger
              {...props}
              render={(props) => (
                <Button
                  {...props}
                  size={size === 'md' ? 'icon-sm-fit' : 'icon-xs-fit'}
                  variant="ghost"
                  className={cn(
                    'size-8 text-muted-foreground/80 hover:bg-primary/4 hover:text-primary/80 t:size-7.5',
                    {
                      't:@md:size-8': size === 'md',
                    },
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <MdOutlineAddReaction
                    className={cn('size-5 t:size-4.5!', {
                      't:@md:size-5!': size === 'md',
                    })}
                  />
                </Button>
              )}
            />
            <TooltipContent side="top">
              {t.sideBar.feed.reactions.addReaction}
            </TooltipContent>
          </Tooltip>
        )}
      />
      <DropdownMenuContent
        side="bottom"
        sideOffset={6}
        align="center"
        className="w-51 min-w-51 p-2.5 t:w-46 t:min-w-46"
      >
        <div className="flex flex-wrap">
          {Object.entries(REACTION_KINDS).map(([kind, emoji], i) => (
            <EmojiReactionButton
              key={i}
              emoji={emoji}
              reactionKind={kind}
              onClick={(reactionKind) => {
                close();
                onReaction(reactionKind);
              }}
            />
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EmojiReactionButton({
  emoji,
  reactionKind,
  onClick,
}: {
  emoji: string;
  reactionKind: string;
  onClick: (reactionKind: string) => void;
}) {
  const isDesktop = useDesktopQuery();

  return (
    <Button
      variant="ghost"
      size={isDesktop ? 'icon-fit' : 'icon-lg-fit'}
      className={isDesktop ? 'text-lg' : 'text-xl'}
      aria-description={reactionKind}
      onClick={(e) => {
        e.stopPropagation();
        onClick(reactionKind);
      }}
    >
      {emoji}
    </Button>
  );
}
