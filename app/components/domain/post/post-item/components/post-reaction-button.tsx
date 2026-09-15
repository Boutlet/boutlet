import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { ReactionIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button, type ButtonProps } from '~/components/ui/primitives/button';
import { getCountFormatter, normalizeCount } from '~/lib/numbers/format-count';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

import { getTopPostReactions } from '../utils/post-item-stats';

// Footer variables also size connected reaction/bookmark controls without extra prop forwarding.
// Fallbacks preserve standalone buttons and the default feed appearance.
export const postActionClassName = [
  'h-[var(--post-action-height,var(--button-size))] gap-[var(--post-action-gap,0.25rem)] px-[var(--post-action-padding,0.375rem)]',
  'text-[length:var(--post-action-font-size,0.75rem)] leading-[var(--post-action-line-height,1rem)] font-normal tabular-nums text-muted-foreground hover:text-foreground',
  '[--button-icon-size:var(--post-action-icon-size,1.125rem)]',
].join(' ');

type Props = ButtonProps & {
  summary?: ReactionSummary;
  post?: Pick<SafePost, 'reactionCount' | 'reactions' | 'reactionSummary'>;
  language: string;
  children?: ReactNode;
};

export function PostReactionButton({
  summary,
  post,
  language,
  className,
  ...props
}: Props) {
  const count = normalizeCount(summary?.total ?? post?.reactionCount ?? 0);
  const top = getTopPostReactions(
    summary ?? post?.reactionSummary ?? post?.reactions ?? [],
  );
  const label = count ? `반응 ${count.toLocaleString(language)}개` : '반응 추가';
  return (
    <Button
      type="button"
      appearance="ghost"
      tone="neutral"
      size="sm"
      className={cn(
        className,
        summary?.myKinds.length ? 'bg-brand-soft text-brand-text' : '',
        postActionClassName,
      )}
      aria-label={label}
      title={label}
      {...props}
    >
      {top.length ? (
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-0.75 text-(length:--post-action-emoji-size,15px) leading-none"
        >
          {top.map(({ kind, emoji, label: name, count: total }) => (
            <span key={kind} title={`${name} ${total.toLocaleString(language)}개`}>
              {emoji}
            </span>
          ))}
        </span>
      ) : (
        <ReactionIcon />
      )}
      <AnimatedCount
        value={count}
        formatValue={getCountFormatter(language)}
        hideZero
        aria-hidden="true"
      />
    </Button>
  );
}
