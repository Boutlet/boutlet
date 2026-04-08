import { cn } from '~/lib/utils';

import { ReactionEmoji } from '../../post-actions/components/post-reaction';

interface Props {
  onCommentReaction: (reactionKind: string) => void;
  myReactionKinds?: Set<string>;
  size?: 'sm' | 'md';
}

export default function CommentReaction({
  onCommentReaction,
  myReactionKinds,
  size = 'sm',
}: Props) {
  return (
    <div className="flex shrink grow-8">
      <div className="flex flex-wrap gap-1 rounded-lg px-1">
        <ReactionEmoji
          onReaction={onCommentReaction}
          myReactionKinds={myReactionKinds}
          size={size}
          className={cn(
            'size-8 text-muted-foreground/80 hover:bg-primary/4 hover:text-primary/80 t:size-7.5',
            {
              't:@md:size-8': size === 'md',
            },
          )}
          iconClassName={cn('size-4.5! t:size-4!', {
            't:@md:size-4.5!': size === 'md',
          })}
        />
      </div>
    </div>
  );
}
