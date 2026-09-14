import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { ReactionIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button, type ButtonProps } from '~/components/ui/primitives/button';
import { getCountFormatter, normalizeCount } from '~/lib/numbers/format-count';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

import { getTopPostReactions } from '../utils/post-item-stats';

export const postActionClassName =
  'gap-1 px-1.5 text-xs font-normal tabular-nums text-muted-foreground hover:text-foreground [--button-icon-size:1.125rem]';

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
          className="inline-flex items-center gap-0.75 text-[15px] leading-none"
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
