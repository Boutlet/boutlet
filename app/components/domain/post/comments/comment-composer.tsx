import { ArrowUp, X } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';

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
              ? '댓글 수정 중'
              : `${target?.author?.displayName ?? '사용자'}님에게 답글 작성 중`}
          </p>
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={mode.type === 'edit' ? '수정 취소' : '답글 취소'}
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
            로그인하고 댓글을 남겨보세요.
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
            aria-label={`${length}자, 최대 ${COMMENT_MAX_LENGTH}자`}
          >
            {length}/{COMMENT_MAX_LENGTH}
          </span>
          <Button
            type="submit"
            size="sm"
            iconOnly
            disabled={disabled}
            loading={submitting}
            aria-label={mode.type === 'edit' ? '댓글 수정 저장' : '댓글 보내기'}
          >
            <ArrowUp />
          </Button>
        </div>
      </div>
      {length > COMMENT_MAX_LENGTH && (
        <p role="status" className="mt-2 text-xs text-danger-text">
          댓글은 멘션을 포함해 400자까지 입력할 수 있어요.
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
