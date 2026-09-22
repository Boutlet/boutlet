import { useId, useLayoutEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { BookmarkIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { getCountFormatter, normalizeCount } from '~/lib/numbers/format-count';

import { postActionClassName } from './post-reaction-button';

type PostBookmarkButtonProps = {
  bookmarked: boolean;
  count: number;
  language: string;
  onToggle?: () => void;
  error?: string | null;
};

export function PostBookmarkButton({
  bookmarked,
  count,
  language,
  onToggle,
  error,
}: PostBookmarkButtonProps) {
  const ui = useUiTranslation();
  const iconRef = useRef<SVGSVGElement>(null);
  const previousBookmarked = useRef(bookmarked);
  const errorId = useId();
  const bookmarkCount = normalizeCount(count);

  useLayoutEffect(() => {
    const before = previousBookmarked.current;
    previousBookmarked.current = bookmarked;
    const icon = iconRef.current;

    // Reuse the V1 fill/pop CSS, but never pop on hydration or virtual remounts.
    if (!icon || before || !bookmarked) return;
    icon.style.removeProperty('animation');
    return () => {
      icon.style.animation = 'none';
    };
  }, [bookmarked]);

  return (
    <div className="ml-auto flex min-w-0 flex-col items-end self-start">
      <Button
        type="button"
        appearance="ghost"
        tone="neutral"
        size="sm"
        className={cn(
          postActionClassName,
          bookmarked && 'text-brand-text hover:text-brand-text',
        )}
        aria-label={ui('posts.bookmarks_7a910')}
        aria-pressed={bookmarked}
        aria-description={ui('posts.value_584ed', {
          p0: bookmarkCount.toLocaleString(language),
        })}
        aria-describedby={error ? errorId : undefined}
        title={
          bookmarked ? ui('posts.removeBookmark_ae728') : ui('posts.bookmarkPost_fb46c')
        }
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          onToggle?.();
        }}
      >
        <BookmarkIcon
          ref={iconRef}
          className={cn(
            'bookmark-icon-svg motion-reduce:animate-none! motion-reduce:transition-none motion-reduce:[&_path]:transition-none',
            bookmarked && 'is-filled',
          )}
          style={{ animation: 'none' }}
        />
        <AnimatedCount
          value={bookmarkCount}
          formatValue={getCountFormatter(language)}
          hideZero
          aria-hidden="true"
        />
      </Button>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1 max-w-52 text-right text-xs text-danger-text"
        >
          {error}
        </p>
      )}
    </div>
  );
}
