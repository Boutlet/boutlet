import { useState } from 'react';

import { CommentIcon, ReactionIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { Toggle } from '~/components/ui/primitives/toggle';
import { TooltipProvider } from '~/components/ui/primitives/tooltip';
import { useUiTranslation } from '~/lib/i18n';
import type { CommentDTO } from '~/lib/posts/comments';
import { REACTION_META } from '~/lib/posts/reactions/reaction-meta';

import { ReactionPicker } from '../post-item/components/reaction-picker';
import { getCommentReactions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

export function CommentActions({ comment }: { comment: CommentDTO }) {
  const ui = useUiTranslation();
  const { data, viewer, requireLogin, requestReply } = usePostCommentsContent();
  const [error, setError] = useState<string | null>(null);
  const [reactionOpen, setReactionOpen] = useState(false);
  const reactions = getCommentReactions(comment, viewer?.id ?? null);
  const unavailable = comment.pending || comment.failed;
  const toggleReaction = async (kind: (typeof reactions.selected)[number]) => {
    if (!requireLogin()) {
      setReactionOpen(false);
      return;
    }
    setError(null);
    try {
      if (!(await data.toggleReaction(comment.id, kind)))
        setError(ui('comments.weCouldnTSaveYourReactionPleaseTryAgain_016f3'));
    } catch {
      setError(ui('comments.weCouldnTSaveYourReactionPleaseTryAgain_016f3'));
    }
  };
  return (
    <div className="mt-1.5 space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          size="xs"
          appearance="ghost"
          tone="neutral"
          className="h-7 gap-1 px-1.5 font-normal text-muted-foreground"
          disabled={unavailable}
          onClick={() => requestReply(comment)}
        >
          <CommentIcon className="size-4" />
          <span>{ui('comments.reply_3e69f')}</span>
        </Button>
        <Popover open={reactionOpen} onOpenChange={setReactionOpen}>
          <PopoverTrigger
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            className="size-7 text-muted-foreground"
            disabled={unavailable}
            aria-label={ui('comments.reactToComment_986cd')}
          >
            <ReactionIcon className="size-4" />
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="start"
            arrow={null}
            positionerProps={{ className: 'z-80' }}
            className="w-60 gap-2 p-3 focus-visible:ring-0"
            onKeyDownCapture={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setReactionOpen(false);
              }
            }}
          >
            <PopoverTitle className="text-xs font-medium">
              {ui('comments.commentReactions_8f46a')}
            </PopoverTitle>
            <TooltipProvider>
              <ReactionPicker
                selected={reactions.selected}
                onToggle={(kind) => void toggleReaction(kind)}
              />
            </TooltipProvider>
            {!viewer && (
              <p className="text-xs text-muted-foreground">
                {ui('comments.logInToLeaveAReaction_481cb')}
              </p>
            )}
          </PopoverContent>
        </Popover>
      </div>
      {!!reactions.counts.length && (
        <div
          role="group"
          aria-label={ui('comments.reactionsByType_1d999')}
          className="flex flex-wrap gap-1.5"
        >
          {reactions.counts.map(({ kind, count }) => (
            <Toggle
              key={kind}
              size="sm"
              appearance="outline"
              tone={reactions.selected.includes(kind) ? 'brand' : 'neutral'}
              pressed={reactions.selected.includes(kind)}
              onPressedChange={() => void toggleReaction(kind)}
              disabled={unavailable}
              aria-label={ui('comments.valueValue_d50c2', {
                p0: ui(REACTION_META[kind].label),
                p1: count,
              })}
              className="h-7 min-w-0 gap-1 rounded-lg px-2 text-xs font-normal"
            >
              <span aria-hidden="true" className="text-[15px]">
                {REACTION_META[kind].emoji}
              </span>
              <span aria-hidden="true" className="tabular-nums">
                {count.toLocaleString()}
              </span>
            </Toggle>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
