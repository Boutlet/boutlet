import { CommentIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { getCountFormatter } from '~/lib/numbers/format-count';

import { postActionClassName } from './post-reaction-button';

export function PostCommentButton({
  count,
  language,
  onClick,
}: {
  count: number;
  language: string;
  onClick?: (trigger: HTMLButtonElement) => void;
}) {
  const ui = useUiTranslation();
  const label =
    count > 0
      ? ui('posts.commentsValue_bbfac', { p0: count.toLocaleString('en') })
      : ui('posts.comment_6d4e9');
  return (
    <Button
      type="button"
      appearance="ghost"
      tone="neutral"
      size="sm"
      className={postActionClassName}
      aria-label={label}
      title={label}
      onClick={(event) => onClick?.(event.currentTarget)}
    >
      <CommentIcon />
      <AnimatedCount
        value={count}
        formatValue={getCountFormatter(language)}
        hideZero
        aria-hidden="true"
      />
    </Button>
  );
}
