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
import { useUiTranslation } from '~/lib/i18n';
import type { CommentDTO } from '~/lib/posts/comments';

import { CommentModerationContext } from './comment-moderation-context';
import { commentPermissions, parseCommentMentions } from './comment-utils';
import { usePostCommentsContent } from './post-comments-context';

/** A list-level host survives optimistic removal of the selected comment row. */
export function CommentModerationProvider({ children }: { children: ReactNode }) {
  const ui = useUiTranslation();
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
  const label = selection?.comment.parentCommentId
    ? ui('comments.reply_3e69f')
    : ui('comments.comment_6d4e9');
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
              ? ui('comments.valueDeleted_8fdbc', { p0: label })
              : ui('comments.yourReportForThisValueHasBeenSubmitted_5bc9e', {
                  p0: label,
                }),
          tone: 'success',
        });
      } else {
        setError(
          selection.kind === 'delete'
            ? ui('comments.weCouldnTDeleteItPleaseTryAgain_38971')
            : ui('comments.weCouldnTSubmitYourReportPleaseTryAgain_960f7'),
        );
      }
    } catch {
      setError(ui('comments.weCouldnTCompleteThisActionPleaseTryAgain_e31ee'));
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
          closeButtonProps={{
            label: ui('comments.closeReportDialog_ab539'),
            disabled: busy,
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {label} {ui('comments.report_2ca2e')}
            </DialogTitle>
            <DialogDescription>
              <span className="line-clamp-2 wrap-anywhere">“{excerpt}”</span>
              {ui('comments.reportReason', { item: label })}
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
                {ui('comments.reasonForReporting_eb04b')}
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
                placeholder={ui(
                  'comments.tellUsWhyYouReReportingThisIn200Characters_775b2',
                )}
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
                {ui('comments.cancel_19b2d')}
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={busy || !reason.trim() || reason.length > 200}
              >
                {ui('comments.report_2ca2e')}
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
              <AlertDialogTitle>
                {ui('comments.deleteItem', { item: label })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {selection && selection.comment.replyCount > 0
                  ? ui('comments.repliesToThisCommentWillAlsoBeDeletedThisCan_cc373')
                  : ui('comments.deletingThisValueCanTBeUndone_37a4c', { p0: label })}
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
              {ui('comments.cancel_19b2d')}
            </Button>
            <Button
              tone="danger"
              loading={busy}
              disabled={busy}
              onClick={() => void confirm()}
            >
              {ui('comments.delete_fc81e')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CommentModerationContext.Provider>
  );
}
