import { type ReactNode, useCallback, useId, useMemo, useRef, useState } from 'react';

import { DeleteIcon } from '~/components/icons';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { TextArea } from '~/components/ui/primitives/text-area';
import { toast } from '~/components/ui/primitives/toast';
import type { CommentDTO } from '~/lib/posts/comments';

import { CommentModerationContext } from './comment-moderation-context';
import { commentPermissions, parseCommentMentions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

/** A list-level host survives optimistic removal of the selected comment row. */
export function CommentModerationProvider({ children }: { children: ReactNode }) {
  const { data, viewer, requireLogin } = usePostCommentsContent();
  const [selection, setSelection] = useState<{
    kind: 'delete' | 'report';
    comment: CommentDTO;
    trigger: HTMLElement | null;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const fallbackFocus = useRef<HTMLDivElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const cancelDelete = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const countId = useId();
  const { clearMutationError } = data;
  const requestModeration = useCallback(
    (kind: 'delete' | 'report', comment: CommentDTO, trigger: HTMLElement | null) => {
      if (busyRef.current || !requireLogin()) return false;
      const permissions = commentPermissions(comment, viewer);
      if (kind === 'delete' ? !permissions.remove : !permissions.report) return false;
      clearMutationError();
      setError(null);
      setReason('');
      setSelection({ kind, comment, trigger });
      setOpen(true);
      return true;
    },
    [requireLogin, viewer, clearMutationError],
  );
  const context = useMemo(() => ({ requestModeration }), [requestModeration]);
  const label = selection?.comment.parentCommentId ? '답글' : '댓글';
  const finalFocus = () =>
    selection?.trigger?.isConnected
      ? selection.trigger
      : (fallbackFocus.current ?? false);
  const onOpenChange = (nextOpen: boolean) => {
    if (!busyRef.current) setOpen(nextOpen);
  };
  const confirm = async () => {
    if (!selection || busyRef.current || !requireLogin()) return;
    if (selection.kind === 'report' && (!reason.trim() || reason.length > 200)) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    clearMutationError();
    try {
      const success =
        selection.kind === 'delete'
          ? await data.remove(selection.comment.id)
          : await data.report(selection.comment.id, reason.trim());
      if (success) {
        setOpen(false);
        toast.add({
          title:
            selection.kind === 'delete'
              ? `${label}을 삭제했어요.`
              : `${label} 신고가 접수되었어요.`,
          tone: 'success',
        });
      } else {
        setError(
          selection.kind === 'delete'
            ? '삭제하지 못했어요. 다시 시도해주세요.'
            : '신고하지 못했어요. 다시 시도해주세요.',
        );
      }
    } catch {
      setError('처리하지 못했어요. 다시 시도해주세요.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const errorMessage = error ? (data.mutationError ?? error) : null;
  const excerpt = selection
    ? parseCommentMentions(selection.comment.content)
        .map((part) => part.text)
        .join('')
    : '';
  return (
    <CommentModerationContext.Provider value={context}>
      <div ref={fallbackFocus} tabIndex={-1} className="min-w-0 outline-none">
        {children}
      </div>
      <Dialog open={open && selection?.kind === 'report'} onOpenChange={onOpenChange}>
        <DialogContent
          size="md"
          initialFocus={reasonInput}
          finalFocus={finalFocus}
          closeButtonProps={{ label: '신고 창 닫기', disabled: busy }}
        >
          <DialogHeader>
            <DialogTitle>{label} 신고</DialogTitle>
            <DialogDescription>
              <span className="line-clamp-2 wrap-anywhere">“{excerpt}”</span>이 {label}을
              신고하는 이유를 알려주세요.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex min-w-0 flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            <div className="space-y-2">
              <label htmlFor={reasonId} className="block text-sm font-semibold">
                신고 사유
              </label>
              <TextArea
                id={reasonId}
                ref={reasonInput}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
                resize="none"
                maxLength={200}
                required
                disabled={busy}
                aria-describedby={countId}
                placeholder="신고 이유를 200자 이내로 알려주세요."
              />
              <p id={countId} className="text-right text-xs text-muted-foreground">
                {reason.length}/200
              </p>
            </div>
            {errorMessage && (
              <p role="alert" className="text-sm text-danger-text">
                {errorMessage}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                appearance="outline"
                tone="neutral"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                취소
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={busy || !reason.trim() || reason.length > 200}
              >
                신고
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={open && selection?.kind === 'delete'}
        onOpenChange={onOpenChange}
      >
        <AlertDialogContent
          tone="danger"
          size="sm"
          initialFocus={cancelDelete}
          finalFocus={finalFocus}
        >
          <AlertDialogHeader>
            <AlertDialogIcon>
              <DeleteIcon />
            </AlertDialogIcon>
            <AlertDialogHeading>
              <AlertDialogTitle>{label}을 삭제할까요?</AlertDialogTitle>
              <AlertDialogDescription>
                {selection && selection.comment.replyCount > 0
                  ? '이 댓글에 달린 답글도 함께 삭제됩니다. 삭제한 내용은 복구할 수 없어요.'
                  : `삭제한 ${label}은 복구할 수 없어요.`}
              </AlertDialogDescription>
            </AlertDialogHeading>
          </AlertDialogHeader>
          {errorMessage && (
            <p role="alert" className="mt-4 text-sm text-danger-text">
              {errorMessage}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancelDelete}
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              취소
            </Button>
            <Button
              tone="danger"
              loading={busy}
              disabled={busy}
              onClick={() => void confirm()}
            >
              삭제
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CommentModerationContext.Provider>
  );
}
