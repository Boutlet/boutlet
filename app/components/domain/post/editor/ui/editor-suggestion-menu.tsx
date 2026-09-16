import type {
  DefaultReactSuggestionItem,
  SuggestionMenuProps,
} from '@boutlet/blocknote-react';
import { LoaderCircleIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';

export function EditorSuggestionMenu({
  items,
  selectedIndex,
  loadingState,
  onItemClick,
}: SuggestionMenuProps<DefaultReactSuggestionItem>) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  return (
    <div
      ref={listRef}
      id="bn-suggestion-menu"
      role="listbox"
      aria-label="삽입할 항목"
      aria-busy={loadingState !== 'loaded'}
      className="boutlet-editor-suggestions max-h-80 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-border bg-surface-raised p-1.5 text-foreground shadow-lg"
    >
      {items.map((item, index) => (
        <div key={`${item.title}-${index}`}>
          {item.group && item.group !== items[index - 1]?.group && (
            <div className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">
              {item.group}
            </div>
          )}
          <button
            type="button"
            role="option"
            id={`bn-suggestion-menu-item-${index}`}
            tabIndex={-1}
            aria-selected={selectedIndex === index}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onItemClick?.(item)}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-neutral-soft aria-selected:bg-brand-soft aria-selected:text-brand-text"
          >
            {item.icon && (
              <span className="flex size-8 shrink-0 items-center justify-center [&>svg]:size-5">
                {item.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{item.title}</span>
              {item.subtext && (
                <span className="block truncate text-xs text-muted-foreground">
                  {item.subtext}
                </span>
              )}
            </span>
          </button>
        </div>
      ))}
      {loadingState !== 'loaded' && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 p-3 text-xs text-muted-foreground"
        >
          <LoaderCircleIcon className="size-4 animate-spin" />
          불러오는 중…
        </div>
      )}
      {loadingState === 'loaded' && items.length === 0 && (
        <div className="p-3 text-sm text-muted-foreground">검색 결과가 없어요.</div>
      )}
    </div>
  );
}
