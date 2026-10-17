import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Mention, MentionsInput, type SuggestionDataItem } from 'react-mentions';

import { useUiTranslation } from '~/lib/i18n';
import { type CommentAuthor, findMentionUsers } from '~/lib/posts/comments';

import { CommentAvatar } from './comment-avatar';

type Props = Pick<
  ComponentPropsWithoutRef<'textarea'>,
  | 'id'
  | 'name'
  | 'placeholder'
  | 'rows'
  | 'aria-label'
  | 'aria-describedby'
  | 'aria-invalid'
> & {
  value: string;
  onChange: (value: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  /** Omit to keep Enter as a newline in larger comment forms. */
  onSubmit?: () => void;
  /** Keep suggestions above scroll clipping while inside a dialog. */
  suggestionsPortalHost?: Element | null;
  searchUsers?: typeof findMentionUsers;
};
export function CommentMentionsInput({
  value,
  onChange,
  inputRef,
  disabled,
  onFocus,
  onBlur,
  onSubmit,
  searchUsers = findMentionUsers,
  suggestionsPortalHost,
  id,
  name,
  rows = 1,
  placeholder,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: Props) {
  const ui = useUiTranslation();
  const container = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const composing = useRef(false);
  const authors = useRef(new Map<string, CommentAuthor>());
  const [searchError, setSearchError] = useState(false);
  useEffect(
    () => () => {
      generation.current += 1;
      if (timer.current) clearTimeout(timer.current);
      abort.current?.abort();
    },
    [searchUsers],
  );
  const search = useCallback(
    (query: string, callback: (items: SuggestionDataItem[]) => void) => {
      if (timer.current) clearTimeout(timer.current);
      abort.current?.abort();
      const current = ++generation.current;
      setSearchError(false);
      if (!query.trim()) {
        callback([]);
        return;
      }
      timer.current = setTimeout(async () => {
        const controller = new AbortController();
        abort.current = controller;
        try {
          const users = await searchUsers(query, controller.signal);
          if (controller.signal.aborted || generation.current !== current) return;
          authors.current = new Map(
            users.filter((user) => user.handle).map((user) => [user.handle!, user]),
          );
          callback(
            users
              .filter((user) => user.handle)
              .map((user) => ({
                id: user.handle!,
                display: user.displayName ?? user.handle!,
              })),
          );
        } catch {
          if (controller.signal.aborted || generation.current !== current) return;
          setSearchError(true);
          callback([]);
        }
      }, 250);
    },
    [searchUsers],
  );
  const minHeight = 32 + (Math.max(1, rows) - 1) * 24;
  const resizeToContent = useCallback(() => {
    const input = inputRef.current;
    const wrapper = container.current;
    if (!input || !wrapper) return;
    // Reset before measuring so deleting text can shrink the composer too.
    wrapper.style.setProperty('--comment-input-height', `${minHeight}px`);
    wrapper.style.setProperty(
      '--comment-input-height',
      `${Math.min(Math.max(128, minHeight), Math.max(minHeight, input.scrollHeight))}px`,
    );
  }, [inputRef, minHeight]);
  useLayoutEffect(resizeToContent, [value, resizeToContent]);
  useLayoutEffect(() => {
    const wrapper = container.current;
    if (!wrapper) return;
    let width = wrapper.getBoundingClientRect().width;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      resizeToContent();
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [resizeToContent]);
  const handleKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement> | KeyboardEvent<HTMLInputElement>,
  ) => {
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)
      return;
    if (onSubmit && event.key === 'Enter' && !event.shiftKey && !event.defaultPrevented) {
      event.preventDefault();
      onSubmit();
    }
  };
  return (
    <div
      ref={container}
      className="relative min-w-0 flex-1"
      onCompositionStartCapture={() => {
        composing.current = true;
      }}
      onCompositionEndCapture={() => {
        composing.current = false;
      }}
      onKeyDownCapture={(event) => {
        // react-mentions owns its bubbling composition handlers. Capture prevents
        // its suggestion picker from consuming an IME confirmation Enter.
        if (
          event.key === 'Enter' &&
          (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)
        )
          event.stopPropagation();
      }}
    >
      <MentionsInput
        id={id}
        name={name}
        value={value}
        inputRef={inputRef}
        onChange={(_event, next) => onChange(next)}
        onFocus={onFocus}
        onBlur={(_event, clickedSuggestion) => {
          if (!clickedSuggestion) onBlur?.();
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder ?? ui('comments.leaveAComment_4f195')}
        rows={rows}
        aria-label={ariaLabel ?? ui('comments.commentText_7cf36')}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        suggestionsPortalHost={suggestionsPortalHost ?? undefined}
        a11ySuggestionsListLabel={ui('comments.chooseSomeoneToMention_9c0cf')}
        allowSuggestionsAboveCursor
        forceSuggestionsAboveCursor
        style={{
          control: {
            height: `var(--comment-input-height, ${minHeight}px)`,
            minHeight,
            fontSize: 16,
            lineHeight: '24px',
          },
          input: {
            height: '100%',
            boxSizing: 'border-box',
            padding: '4px 0',
            margin: 0,
            border: 0,
            outline: 0,
            resize: 'none',
            backgroundColor: 'transparent',
            color: 'var(--bui-fg)',
            caretColor: 'var(--bui-fg)',
            fontFamily: 'inherit',
            fontSize: 16,
            lineHeight: '24px',
            overflowY: 'auto',
            overflowX: 'hidden',
          },
          highlighter: {
            height: '100%',
            boxSizing: 'border-box',
            padding: '4px 0',
            border: 0,
            color: 'transparent',
            fontFamily: 'inherit',
            fontSize: 16,
            lineHeight: '24px',
            overflow: 'hidden',
          },
          suggestions: {
            backgroundColor: 'transparent',
            zIndex: suggestionsPortalHost ? 20 : 10,
            list: {
              maxHeight: 200,
              overflowY: 'auto',
              margin: 0,
              padding: 0,
              listStyleType: 'none',
            },
          },
        }}
        customSuggestionsContainer={(children) => (
          <div className="max-w-72 min-w-52 overflow-hidden rounded-xl border border-border bg-surface-raised py-1 shadow-lg">
            {children}
          </div>
        )}
      >
        <Mention
          trigger="@"
          markup="@{__id__}"
          displayTransform={(id) => `@${id}`}
          data={search}
          appendSpaceOnAdd
          // react-mentions hides ordinary highlighter text; the textarea renders
          // glyphs while this layer only marks mentions behind them.
          style={{
            color: 'transparent',
            backgroundColor: 'var(--bui-brand-soft)',
            borderRadius: 3,
            fontWeight: 'inherit',
          }}
          renderSuggestion={(suggestion, _search, _display, _index, focused) => {
            const author = authors.current.get(String(suggestion.id)) ?? null;
            return (
              <div
                className={`flex items-center gap-2 px-3 py-2 ${focused ? 'bg-neutral-soft' : ''}`}
              >
                <CommentAvatar author={author} small />
                <div className="min-w-0 text-sm">
                  <p className="truncate font-medium">{suggestion.display}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    @{suggestion.id}
                  </p>
                </div>
              </div>
            );
          }}
        />
      </MentionsInput>
      {searchError && (
        <p role="status" className="mt-1 text-xs text-muted-foreground">
          {ui('comments.noUsersFoundTryAnotherName_cc157')}
        </p>
      )}
    </div>
  );
}
