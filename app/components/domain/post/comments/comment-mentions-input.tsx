import {
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Mention, MentionsInput, type SuggestionDataItem } from 'react-mentions';

import { type CommentAuthor, findMentionUsers } from '~/lib/posts/comments';

import { CommentAvatar } from './comment-avatar';

type Props = {
  value: string;
  onChange: (value: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmit: () => void;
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
}: Props) {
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
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || !container.current) return;
    container.current.style.setProperty('--comment-input-height', '36px');
    container.current.style.setProperty(
      '--comment-input-height',
      `${Math.min(144, Math.max(36, input.scrollHeight))}px`,
    );
  }, [value, inputRef]);
  const handleKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement> | KeyboardEvent<HTMLInputElement>,
  ) => {
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229)
      return;
    if (event.key === 'Enter' && !event.shiftKey && !event.defaultPrevented) {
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
        value={value}
        inputRef={inputRef}
        onChange={(_event, next) => onChange(next)}
        onFocus={onFocus}
        onBlur={(_event, clickedSuggestion) => {
          if (!clickedSuggestion) onBlur?.();
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder="댓글을 남겨보세요. @로 사용자를 언급할 수 있어요."
        aria-label="댓글 내용"
        a11ySuggestionsListLabel="멘션할 사용자 선택"
        allowSuggestionsAboveCursor
        forceSuggestionsAboveCursor
        style={{
          control: {
            height: 'var(--comment-input-height, 36px)',
            minHeight: 36,
            fontSize: 16,
            lineHeight: '24px',
          },
          input: {
            height: '100%',
            padding: 0,
            margin: 0,
            border: 0,
            outline: 0,
            resize: 'none',
            backgroundColor: 'transparent',
            color: 'transparent',
            caretColor: 'var(--bui-fg)',
            fontFamily: 'inherit',
            fontSize: 16,
            lineHeight: '24px',
            overflowY: 'auto',
            overflowX: 'hidden',
          },
          highlighter: {
            height: '100%',
            padding: 0,
            border: 0,
            color: 'var(--bui-fg)',
            fontFamily: 'inherit',
            fontSize: 16,
            lineHeight: '24px',
            overflow: 'hidden',
          },
          suggestions: {
            zIndex: 10,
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
          style={{ color: 'var(--bui-brand-text)' }}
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
          사용자를 찾지 못했어요. 다시 입력해주세요.
        </p>
      )}
    </div>
  );
}
