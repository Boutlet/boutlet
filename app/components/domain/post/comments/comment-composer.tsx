import { ArrowUp, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';

import { CommentAvatar } from './comment-avatar';
import { CommentMentionsInput } from './comment-mentions-input';
import { COMMENT_MAX_LENGTH, commentLength } from './comment-utils';
import { usePostCommentsUI } from './post-comments-context';

export function CommentComposer({
  autoFocus = false,
  onFocusChange,
  className,
  hidden = false,
}: {
  autoFocus?: boolean;
  onFocusChange?: (value: boolean) => void;
  className?: string;
  hidden?: boolean;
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
  const input = useRef<HTMLTextAreaElement>(null);
  const initialFocusHandled = useRef(false);
  useEffect(() => {
    if (hidden || !viewer || !input.current) return;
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
  }, [autoFocus, focusRequest, handledFocusRequest, acknowledgeFocus, hidden, viewer]);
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
        'relative rounded-xl border border-border-subtle bg-surface-raised p-3',
        className,
      )}
    >
      {mode.type !== 'create' && (
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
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
      <div className="flex items-start gap-2.5">
        <CommentAvatar author={viewer} small />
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
            className="h-auto min-h-9 w-full justify-start px-0 text-left text-sm font-normal whitespace-normal"
            onClick={requireLogin}
          >
            로그인하고 댓글을 남겨보세요.
          </Button>
        )}
      </div>
      <div className="mt-2 flex items-center justify-end gap-3">
        <span
          className={cn(
            'text-[11px] text-muted-foreground tabular-nums',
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
