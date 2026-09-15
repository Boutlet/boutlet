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
import type { CommentDTO } from '~/lib/posts/comments';
import { REACTION_META } from '~/lib/posts/reactions/reaction-meta';

import { ReactionPicker } from '../post-item/components/reaction-picker';
import { getCommentReactions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

export function CommentActions({ comment }: { comment: CommentDTO }) {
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
        setError('반응을 반영하지 못했어요. 다시 시도해주세요.');
    } catch {
      setError('반응을 반영하지 못했어요. 다시 시도해주세요.');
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
          <span>답글</span>
        </Button>
        <Popover open={reactionOpen} onOpenChange={setReactionOpen}>
          <PopoverTrigger
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            className="size-7 text-muted-foreground"
            disabled={unavailable}
            aria-label="댓글에 반응 남기기"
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
            <PopoverTitle className="text-xs font-medium">댓글 반응</PopoverTitle>
            <TooltipProvider>
              <ReactionPicker
                selected={reactions.selected}
                onToggle={(kind) => void toggleReaction(kind)}
              />
            </TooltipProvider>
            {!viewer && (
              <p className="text-xs text-muted-foreground">
                로그인 후 반응을 남길 수 있어요.
              </p>
            )}
          </PopoverContent>
        </Popover>
      </div>
      {!!reactions.counts.length && (
        <div
          role="group"
          aria-label="댓글 반응별 집계"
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
              aria-label={`${REACTION_META[kind].label}, ${count}개`}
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
