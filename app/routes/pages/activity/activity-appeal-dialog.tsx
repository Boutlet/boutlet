import { useEffect, useId, useRef, useState } from 'react';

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
import { ActivityAppealError, submitActivityAppeal } from '~/lib/activity/appeals';
import type { ActivitySubmission } from '~/lib/activity/types';
import { useUiTranslation } from '~/lib/i18n';

const errorKeys: Record<string, string> = {
  'signal-appeal-invalid': 'activity.appealErrorInvalid',
  'signal-appeal-unavailable': 'activity.appealErrorUnavailable',
  'signal-appeal-result-changed': 'activity.appealErrorChanged',
  'signal-appeal-not-ready': 'activity.appealErrorNotReady',
  'signal-appeal-closed': 'activity.appealErrorClosed',
  'signal-appeal-already-submitted': 'activity.appealErrorDuplicate',
  unauthorized: 'activity.appealErrorUnauthorized',
};

export function ActivityAppealDialog({
  submission,
  targetTitle,
  onSubmitted,
  submit = submitActivityAppeal,
}: {
  submission: ActivitySubmission;
  targetTitle: string;
  onSubmitted?: () => void;
  /** Allows the same dialog behavior to be exercised without submitting an appeal. */
  submit?: typeof submitActivityAppeal;
}) {
  const ui = useUiTranslation();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<ActivitySubmission | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const countId = useId();
  // The appeal must address the result the user opened, even if activity revalidates.
  const selected = selection ?? submission;
  const liveUnavailable =
    open && !submitted
      ? submission.decision?.id !== selected.decision?.id
        ? 'activity.appealErrorChanged'
        : !submission.canAppeal
          ? submission.appealUnavailableReason === 'deadlinePassed' ||
            submission.appealUnavailableReason === 'final' ||
            submission.appealUnavailableReason === 'withdrawn'
            ? 'activity.appealErrorClosed'
            : submission.appealUnavailableReason === 'alreadyAppealed'
              ? 'activity.appealErrorDuplicate'
              : submission.appealUnavailableReason === 'reviewOpen'
                ? 'activity.appealErrorNotReady'
                : 'activity.appealErrorChanged'
          : null
      : null;
  useEffect(() => () => request.current?.abort(), []);
  const refreshActivity = () => {
    // Cache refresh failures must not turn a successful write into an error receipt.
    void Promise.resolve()
      .then(() => onSubmitted?.())
      .catch(() => {});
  };

  const confirm = async () => {
    if (
      request.current ||
      submitted ||
      unavailable ||
      liveUnavailable ||
      !selected.canAppeal ||
      !selected.decision ||
      !reason.trim() ||
      reason.length > 2_000
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    try {
      await submit(
        {
          submissionId: selected.submissionId,
          decisionId: selected.decision.id,
          reason: reason.trim(),
        },
        controller.signal,
      );
      controller.signal.throwIfAborted();
      setSubmitted(true);
      // Refresh activity data after a successful write, while keeping the receipt visible.
      refreshActivity();
    } catch (cause) {
      if (controller.signal.aborted) return;
      const code = cause instanceof ActivityAppealError ? cause.code : '';
      setError(ui(errorKeys[code] ?? 'activity.appealErrorFailed'));
      setUnavailable(
        Boolean(code && code !== 'signal-appeal-invalid' && errorKeys[code]),
      );
      if (
        [
          'signal-appeal-result-changed',
          'signal-appeal-closed',
          'signal-appeal-already-submitted',
        ].includes(code)
      ) {
        refreshActivity();
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  };

  return (
    <>
      {(submission.canAppeal || submitted || selection) && (
        <Button
          ref={trigger}
          size="sm"
          appearance="outline"
          aria-disabled={submitted || !submission.canAppeal || undefined}
          onClick={() => {
            if (submitted || !submission.canAppeal) return;
            setReason('');
            setError(null);
            setUnavailable(false);
            setSelection(submission);
            setOpen(true);
          }}
        >
          {ui(
            submitted
              ? 'activity.appealSubmitted'
              : submission.canAppeal
                ? 'activity.appealAction'
                : 'activity.appealUnavailable',
          )}
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!request.current) setOpen(value);
        }}
      >
        <DialogContent
          size="md"
          initialFocus={submitted ? undefined : input}
          finalFocus={trigger}
          closeButtonProps={{ label: ui('activity.appealClose'), disabled: busy }}
        >
          <DialogHeader>
            <DialogTitle>
              {ui(submitted ? 'activity.appealSuccessTitle' : 'activity.appealTitle')}
            </DialogTitle>
            <DialogDescription>
              <span className="mb-1 line-clamp-2 block wrap-anywhere">{targetTitle}</span>
              {ui(
                submitted
                  ? 'activity.appealSuccessDescription'
                  : 'activity.appealDescription',
              )}
            </DialogDescription>
          </DialogHeader>
          {submitted ? (
            <>
              <p role="status" className="text-sm text-brand-text">
                {ui('activity.appealSubmitted')}
              </p>
              <DialogFooter>
                <Button onClick={() => setOpen(false)}>
                  {ui('activity.appealDone')}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form
              className="flex min-w-0 flex-col gap-5"
              onSubmit={(event) => {
                event.preventDefault();
                void confirm();
              }}
            >
              {selected.decision && (
                <p className="text-sm text-muted-foreground">
                  {ui('activity.provisionalReview')} ·{' '}
                  {ui(`activity.verdict_${selected.decision.verdict}`)}
                </p>
              )}
              <div className="space-y-2">
                <label htmlFor={reasonId} className="block text-sm font-semibold">
                  {ui('activity.appealReason')}
                </label>
                <TextArea
                  id={reasonId}
                  ref={input}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={5}
                  resize="vertical"
                  maxLength={2_000}
                  required
                  disabled={busy || unavailable || Boolean(liveUnavailable)}
                  aria-describedby={countId}
                  placeholder={ui('activity.appealPlaceholder')}
                />
                <p
                  id={countId}
                  className="text-right text-xs text-muted-foreground tabular-nums"
                >
                  {reason.length}/2,000
                </p>
              </div>
              {(error || liveUnavailable) && (
                <p role="alert" className="text-sm text-danger-text">
                  {error || ui(liveUnavailable!)}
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
                  {ui('activity.appealCancel')}
                </Button>
                <Button
                  type="submit"
                  loading={busy}
                  disabled={
                    busy ||
                    unavailable ||
                    Boolean(liveUnavailable) ||
                    !reason.trim() ||
                    reason.length > 2_000 ||
                    !selected.canAppeal
                  }
                >
                  {ui('activity.appealSubmit')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
