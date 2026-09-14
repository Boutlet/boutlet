import { MoreHorizontal } from 'lucide-react';
import { useId, useState } from 'react';

import { CommentIcon, ReactionIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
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
import { commentLength, commentPermissions, getCommentReactions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

export function CommentActions({ comment }: { comment: CommentDTO }) {
  const { data, viewer, postAuthorId, requireLogin, requestReply, requestEdit } =
    usePostCommentsContent();
  const [dialog, setDialog] = useState<'delete' | 'report' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reactionOpen, setReactionOpen] = useState(false);
  const reasonId = useId();
  const permissions = commentPermissions(comment, viewer, postAuthorId);
  const reactions = getCommentReactions(comment, viewer?.id ?? null);
  const unavailable = comment.pending || comment.failed;
  const toggleReaction = async (kind: (typeof reactions.selected)[number]) => {
    if (!requireLogin()) return;
    setError(null);
    try {
      if (!(await data.toggleReaction(comment.id, kind)))
        setError('반응을 반영하지 못했어요. 다시 시도해주세요.');
    } catch {
      setError('반응을 반영하지 못했어요. 다시 시도해주세요.');
    }
  };
  const confirm = async () => {
    if (busy || !requireLogin()) return;
    setBusy(true);
    setError(null);
    try {
      const success =
        dialog === 'delete'
          ? await data.remove(comment.id)
          : await data.report(comment.id, reason.trim() || undefined);
      if (success) {
        setDialog(null);
        setReason('');
      } else setError('처리하지 못했어요. 다시 시도해주세요.');
    } catch {
      setError('처리하지 못했어요. 다시 시도해주세요.');
    } finally {
      setBusy(false);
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
        <Menu>
          <MenuTrigger
            appearance="icon"
            size="sm"
            className="size-7 text-muted-foreground"
            disabled={unavailable}
            aria-label="댓글 더 보기"
          >
            <MoreHorizontal />
          </MenuTrigger>
          <MenuPortal>
            <MenuPositioner side="bottom" align="end" sideOffset={4}>
              <MenuPopup>
                {permissions.edit && (
                  <MenuItem onClick={() => requestEdit(comment)}>수정</MenuItem>
                )}
                {permissions.report && (
                  <MenuItem
                    onClick={() => {
                      if (requireLogin()) {
                        setDialog('report');
                        setError(null);
                      }
                    }}
                  >
                    신고
                  </MenuItem>
                )}
                {permissions.remove && (
                  <MenuItem
                    className="text-danger-text"
                    onClick={() => {
                      setDialog('delete');
                      setError(null);
                    }}
                  >
                    삭제
                  </MenuItem>
                )}
              </MenuPopup>
            </MenuPositioner>
          </MenuPortal>
        </Menu>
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
      {dialog && (
        <div
          role="group"
          aria-label={dialog === 'delete' ? '댓글 삭제 확인' : '댓글 신고'}
          className="space-y-2 rounded-xl border border-border-subtle bg-neutral-soft p-3"
        >
          {dialog === 'delete' ? (
            <p className="text-sm">
              {comment.replyCount > 0
                ? '이 댓글과 답글을 함께 삭제할까요?'
                : '이 댓글을 삭제할까요?'}
            </p>
          ) : (
            <>
              <label htmlFor={reasonId} className="block text-sm">
                신고 사유 <span className="text-xs text-muted-foreground">(선택)</span>
              </label>
              <textarea
                id={reasonId}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                className="w-full resize-none rounded-lg border border-border bg-surface-raised p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
                placeholder="신고 이유를 200자 이내로 알려주세요."
              />
              <p className="text-right text-xs text-muted-foreground">
                {commentLength(reason)}/200
              </p>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button
              appearance="ghost"
              tone="neutral"
              size="xs"
              disabled={busy}
              onClick={() => setDialog(null)}
            >
              취소
            </Button>
            <Button
              tone={dialog === 'delete' ? 'danger' : 'brand'}
              size="xs"
              disabled={busy || commentLength(reason) > 200}
              loading={busy}
              onClick={() => void confirm()}
            >
              {dialog === 'delete' ? '삭제' : '신고하기'}
            </Button>
          </div>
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
