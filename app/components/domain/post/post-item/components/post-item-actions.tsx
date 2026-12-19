import { type ReactNode, useContext } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { ViewIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { getCountFormatter } from '~/lib/numbers/format-count';

import { PostCurationMenu } from '../../curation/post-curation-menu';
import { PostCurationUiContext } from '../../curation/post-curation-ui-context';
import { normalizePostCount } from '../utils/post-item-stats';
import { PostBookmarkButton } from './post-bookmark-button';
import { PostCommentButton } from './post-comment-button';
import { postActionClassName, PostReactionButton } from './post-reaction-button';
import { PostThreadMenu } from './post-thread-menu';

export type PostItemActionsSize = 'sm' | 'lg';

type PostItemActionsProps = {
  /** sm preserves feed sizing; lg provides roomier detail-page controls. */
  size?: PostItemActionsSize;
  post: Pick<
    SafePost,
    | 'commentCount'
    | 'reactionCount'
    | 'bookmarkCount'
    | 'reactions'
    | 'reactionSummary'
    | 'boutContext'
    | 'connectedPostCount'
    | 'curationSummary'
  > &
    Partial<Pick<SafePost, 'id'>>;
  language: string;
  reactionControl?: ReactNode;
  bookmarkControl?: ReactNode;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  /** Only the detail page supplies its projected count, including zero. */
  viewCount?: number;
  className?: string;
};

const actionClassName = postActionClassName;

export default function PostItemActions({
  size = 'sm',
  post,
  language,
  reactionControl,
  bookmarkControl,
  onCommentClick,
  viewCount,
  className,
}: PostItemActionsProps) {
  const ui = useUiTranslation();
  const curationUiEnabled = useContext(PostCurationUiContext);
  const commentCount = normalizePostCount(post.commentCount);
  const bookmarkCount = normalizePostCount(post.bookmarkCount);

  return (
    <div
      role="group"
      aria-label={ui('posts.postActivity_d44ea')}
      data-no-post-open
      data-post-actions-size={size}
      className={cn(
        '@container cursor-default border-t border-border-subtle',
        size === 'lg'
          ? 'pt-4 [--post-action-emoji-size:1.1875rem] [--post-action-font-size:0.8125rem] [--post-action-gap:0.3125rem] [--post-action-height:2.5rem] [--post-action-icon-size:1.375rem] [--post-action-line-height:1.125rem] [--post-action-padding:0.5625rem]'
          : 'pt-3',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-0.5 gap-y-0.5">
          <PostCommentButton
            count={commentCount}
            language={language}
            onClick={onCommentClick}
          />
          {reactionControl ?? <PostReactionButton post={post} language={language} />}
          {viewCount !== undefined && (
            <PostViewCount count={viewCount} language={language} />
          )}
        </div>
        <div
          data-slot="post-actions-trailing"
          className="ml-auto flex shrink-0 items-start gap-0.5"
        >
          {curationUiEnabled && post.id && (
            <PostCurationMenu
              postId={post.id}
              count={post.curationSummary?.participantCount}
              language={language}
            />
          )}
          <PostThreadMenu post={post} language={language} />
          {bookmarkControl ?? (
            <PostBookmarkButton
              bookmarked={false}
              count={bookmarkCount}
              language={language}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function PostViewCount({ count, language }: { count: number; language: string }) {
  const ui = useUiTranslation();
  const value = normalizePostCount(count);
  const label = ui('posts.viewsValue_e21da', { p0: value.toLocaleString('en') });
  return (
    <Button
      type="button"
      appearance="ghost"
      tone="neutral"
      size="sm"
      className={actionClassName}
      aria-label={label}
      title={label}
    >
      <ViewIcon />
      <AnimatedCount
        value={value}
        formatValue={getCountFormatter(language)}
        aria-hidden="true"
      />
    </Button>
  );
}
