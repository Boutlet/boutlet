import { ArrowUp, X } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { CommentAvatar } from './comment-avatar';
import { CommentMentionsInput } from './comment-mentions-input';
import { COMMENT_MAX_LENGTH, commentLength } from './comment-utils';
import { usePostCommentsUI } from './post-comments-context';

export function CommentComposer({
  autoFocus = false,
  inputRef,
  onFocusChange,
  className,
  hidden = false,
  focusEnabled = true,
}: {
  autoFocus?: boolean;
  /** Lets an overlay focus the textarea through its own focus manager. */
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  onFocusChange?: (value: boolean) => void;
  className?: string;
  hidden?: boolean;
  /** Disable automatic focus while an animated container is offscreen. */
  focusEnabled?: boolean;
}) {
  const ui = useUiTranslation();
  const {
    viewer,
    draft,
    setDraft,
    mode,
    target,
    focusRequest,
    handledFocusRequest,
    acknowledgeFocus,
    setFocused,
    isFocused,
    submitting,
    notice,
    requireLogin,
    cancelMode,
    submit,
    mentionSearch,
  } = usePostCommentsUI();
  const localInputRef = useRef<HTMLTextAreaElement>(null);
  const input = inputRef ?? localInputRef;
  const initialFocusHandled = useRef(false);
  useEffect(() => {
    if (hidden || !focusEnabled || !viewer || !input.current) return;
    if (
      (autoFocus && !initialFocusHandled.current) ||
      focusRequest > handledFocusRequest
    ) {
      input.current.focus({ preventScroll: true });
      if (document.activeElement === input.current) {
        initialFocusHandled.current = true;
        acknowledgeFocus(focusRequest);
      }
    }
  }, [
    autoFocus,
    focusEnabled,
    focusRequest,
    handledFocusRequest,
    acknowledgeFocus,
    hidden,
    input,
    viewer,
  ]);
  useEffect(() => () => setFocused(false), [setFocused]);
  useEffect(() => {
    onFocusChange?.(isFocused);
  }, [isFocused, onFocusChange]);
  const length = commentLength(draft);
  const disabled =
    !viewer ||
    submitting ||
    !draft.trim() ||
    length > COMMENT_MAX_LENGTH ||
    (mode.type === 'edit' && draft.trim() === target?.content);
  return (
    <form
      hidden={hidden}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className={cn(
        'relative rounded-xl border border-border bg-surface-raised p-2',
        'shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_2px_rgb(15_23_42/0.08)]',
        'transition-[color,background-color,border-color,box-shadow] duration-150 ease-out',
        'hover:not-focus-within:border-border-strong',
        'focus-within:border-brand-border focus-within:ring-[3px] focus-within:ring-brand-ring',
        'motion-reduce:transition-none',
        className,
      )}
    >
      {mode.type !== 'create' && (
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
          <p className="truncate text-xs text-muted-foreground">
            {mode.type === 'edit'
              ? ui('editor.editingComment_9c661')
              : ui('editor.replyingToValue_a3330', {
                  p0: target?.author?.displayName ?? ui('comments.user'),
                })}
          </p>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={
              mode.type === 'edit'
                ? ui('editor.cancelEditing_b53a4')
                : ui('editor.cancelReply_4131a')
            }
            onClick={cancelMode}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="flex items-end gap-2.5">
        <CommentAvatar author={viewer} />
        {viewer ? (
          <CommentMentionsInput
            value={draft}
            searchUsers={mentionSearch}
            onChange={setDraft}
            inputRef={input}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmit={() => {
              if (!disabled) void submit();
            }}
          />
        ) : (
          <Button
            appearance="ghost"
            tone="neutral"
            className="h-auto min-h-8 min-w-0 flex-1 justify-start px-0 text-left text-sm font-normal whitespace-normal"
            onClick={requireLogin}
          >
            {ui('editor.logInToJoinTheConversation_36376')}
          </Button>
        )}
        <div className="flex shrink-0 flex-col items-center gap-1">
          <span
            className={cn(
              length < COMMENT_MAX_LENGTH - 80
                ? 'sr-only'
                : 'text-[10px] leading-3 text-muted-foreground tabular-nums',
              length > COMMENT_MAX_LENGTH && 'text-danger-text',
            )}
            aria-label={ui('editor.valueOfValueCharacters_d8742', {
              p0: length,
              p1: COMMENT_MAX_LENGTH,
            })}
          >
            {length}/{COMMENT_MAX_LENGTH}
          </span>
          <Button
            type="submit"
            size="sm"
            iconOnly
            disabled={disabled}
            loading={submitting}
            aria-label={
              mode.type === 'edit'
                ? ui('editor.saveComment_41278')
                : ui('editor.sendComment_960de')
            }
          >
            <ArrowUp />
          </Button>
        </div>
      </div>
      {length > COMMENT_MAX_LENGTH && (
        <p role="status" className="mt-2 text-xs text-danger-text">
          {ui('editor.commentsCanBeUpTo400CharactersIncludingMentions_8805c')}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-2 text-xs text-danger-text">
          {notice}
        </p>
      )}
    </form>
  );
}
