import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from 'tailwind-variants';

import { DeleteIcon, UserBlockIcon } from '~/components/icons';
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
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import {
  type PostMenuAction,
  postMenuPermissions,
  type PostMenuTarget,
  type PostMenuViewer,
  PostMoreContext,
} from './post-more-context';

export type PostMoreActions = {
  remove: (post: PostMenuTarget, signal: AbortSignal) => Promise<void>;
  report: (post: PostMenuTarget, reason: string, signal: AbortSignal) => Promise<void>;
  block: (post: PostMenuTarget, signal: AbortSignal) => Promise<void>;
};

/** Keep dialogs mounted when a feed item disappears or a virtual row is recycled. */
export function PostMoreProvider({
  children,
  viewer,
  actions,
  onEdit,
  contentClassName,
}: {
  children: ReactNode;
  contentClassName?: string;
  viewer: PostMenuViewer;
  actions: PostMoreActions;
  onEdit?: (post: PostMenuTarget) => void;
}) {
  const ui = useUiTranslation();
  const [selection, setSelection] = useState<{
    kind: PostMenuAction;
    post: PostMenuTarget;
    trigger: HTMLElement | null;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const fallbackFocus = useRef<HTMLDivElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const countId = useId();
  useEffect(() => () => request.current?.abort(), []);

  const requireLogin = useCallback(() => {
    if (viewer) return true;
    openLoginDialog();
    return false;
  }, [viewer]);
  const requestAction = useCallback(
    (kind: PostMenuAction, post: PostMenuTarget, trigger: HTMLElement | null) => {
      if (request.current || !requireLogin()) return false;
      const permissions = postMenuPermissions(post, viewer);
      if (kind === 'delete' ? !permissions.manage : !permissions[kind]) return false;
      setSelection({ kind, post, trigger });
      setReason('');
      setError(null);
      setOpen(true);
      return true;
    },
    [requireLogin, viewer],
  );
  const context = useMemo(
    () => ({
      viewer,
      canEdit: !!onEdit,
      requestEdit: (post: PostMenuTarget) => {
        if (requireLogin() && postMenuPermissions(post, viewer).manage) onEdit?.(post);
      },
      requestAction,
    }),
    [viewer, onEdit, requireLogin, requestAction],
  );
  const finalFocus = () =>
    selection?.trigger?.isConnected
      ? selection.trigger
      : (fallbackFocus.current ?? false);
  const onOpenChange = (nextOpen: boolean) => {
    if (!request.current) setOpen(nextOpen);
  };
  const confirm = async () => {
    if (!selection || request.current || !requireLogin()) return;
    if (selection.kind === 'report' && (!reason.trim() || reason.length > 200)) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    try {
      const { post, kind } = selection;
      if (kind === 'delete') await actions.remove(post, controller.signal);
      else if (kind === 'report')
        await actions.report(post, reason.trim(), controller.signal);
      else await actions.block(post, controller.signal);
      controller.signal.throwIfAborted();
      setOpen(false);
      toast.add({
        title:
          kind === 'delete'
            ? ui('posts.postDeleted_19a1e')
            : kind === 'report'
              ? ui('posts.yourReportHasBeenSubmitted_48c1e')
              : ui('posts.userBlockedTheirPostsAreNowHiddenFromYourFeed_563fb'),
        tone: 'success',
      });
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : ui('posts.weCouldnTCompleteThisActionPleaseTryAgain_e31ee'),
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  };
  const isDelete = selection?.kind === 'delete';
  const excerpt =
    selection?.post.title ||
    selection?.post.previewText ||
    ui('posts.selectedPost_986e7');
  return (
    <PostMoreContext.Provider value={context}>
      <div
        ref={fallbackFocus}
        tabIndex={-1}
        className={cn('min-h-full min-w-0 outline-none', contentClassName)}
      >
        {children}
      </div>
      <Dialog open={open && selection?.kind === 'report'} onOpenChange={onOpenChange}>
        <DialogContent
          size="md"
          initialFocus={reasonInput}
          finalFocus={finalFocus}
          closeButtonProps={{
            label: ui('posts.closeReportDialog_ab539'),
            disabled: busy,
          }}
        >
          <DialogHeader>
            <DialogTitle>{ui('posts.reportPost_be66c')}</DialogTitle>
            <DialogDescription>
              <span className="line-clamp-2 wrap-anywhere">“{excerpt}”</span>
              {ui('posts.tellUsWhyYouReReportingThisPost_63e3a')}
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
                {ui('posts.reasonForReporting_eb04b')}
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
                placeholder={ui('posts.tellUsWhyYouReReportingThisIn200Characters_775b2')}
              />
              <p id={countId} className="text-right text-xs text-muted-foreground">
                {reason.length}/200
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger-text">
                {error}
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
                {ui('posts.cancel_19b2d')}
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={busy || !reason.trim() || reason.length > 200}
              >
                {ui('posts.report_2ca2e')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={open && (selection?.kind === 'delete' || selection?.kind === 'block')}
        onOpenChange={onOpenChange}
      >
        <AlertDialogContent
          tone={isDelete ? 'danger' : 'neutral'}
          size="sm"
          initialFocus={cancelButton}
          finalFocus={finalFocus}
        >
          <AlertDialogHeader>
            <AlertDialogIcon>
              {isDelete ? <DeleteIcon /> : <UserBlockIcon />}
            </AlertDialogIcon>
            <AlertDialogHeading>
              <AlertDialogTitle>
                {isDelete
                  ? ui('posts.deleteThisPost_57d3e')
                  : ui('posts.blockThisUser_969a6')}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isDelete
                  ? ui('posts.deletingAPostCanTBeUndone_4a82d')
                  : ui('posts.postsByValueWillNoLongerAppearInYourFeed_43940', {
                      p0: selection?.post.author?.displayName || ui('posts.thisUser'),
                    })}
              </AlertDialogDescription>
            </AlertDialogHeading>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger-text">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancelButton}
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              {ui('posts.cancel_19b2d')}
            </Button>
            <Button
              tone={isDelete ? 'danger' : 'brand'}
              loading={busy}
              disabled={busy}
              onClick={() => void confirm()}
            >
              {isDelete ? ui('posts.delete_fc81e') : ui('posts.block_bb856')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PostMoreContext.Provider>
  );
}
