import type { ReactNode } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { BookmarkIcon, CommentIcon, ViewIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';
import { getCountFormatter } from '~/lib/numbers/format-count';

import { normalizePostCount } from '../utils/post-item-stats';
import { postActionClassName, PostReactionButton } from './post-reaction-button';

type PostItemActionsProps = {
  post: Pick<
    SafePost,
    | 'commentCount'
    | 'reactionCount'
    | 'viewCount'
    | 'bookmarkCount'
    | 'reactions'
    | 'reactionSummary'
  >;
  language: string;
  reactionControl?: ReactNode;
  /** Locally projected impressions, before the server confirms the batch. */
  viewCount?: number;
};

const actionClassName = postActionClassName;

export default function PostItemActions({
  post,
  language,
  reactionControl,
  viewCount: projectedViewCount,
}: PostItemActionsProps) {
  const formatCount = getCountFormatter(language);
  const commentCount = normalizePostCount(post.commentCount);
  const viewCount = normalizePostCount(projectedViewCount ?? post.viewCount);
  const bookmarkCount = normalizePostCount(post.bookmarkCount);
  const commentLabel =
    commentCount > 0 ? `댓글 ${commentCount.toLocaleString('en')}개` : '댓글';
  const viewLabel = `조회수 ${viewCount.toLocaleString('en')}회`;
  const bookmarkLabel =
    bookmarkCount > 0 ? `북마크 ${bookmarkCount.toLocaleString('en')}개` : '북마크';

  return (
    <div
      role="group"
      aria-label="포스트 활동"
      className="@container border-t border-border-subtle pt-3"
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-0.5 gap-y-0.5">
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className={actionClassName}
            aria-label={commentLabel}
            title={commentLabel}
          >
            <CommentIcon />
            <AnimatedCount
              value={commentCount}
              formatValue={formatCount}
              hideZero
              aria-hidden="true"
            />
          </Button>
          {reactionControl ?? <PostReactionButton post={post} language={language} />}
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className={actionClassName}
            aria-label={viewLabel}
            title={viewLabel}
          >
            <ViewIcon />
            <AnimatedCount
              value={viewCount}
              formatValue={formatCount}
              aria-hidden="true"
            />
          </Button>
        </div>
        <Button
          type="button"
          appearance="ghost"
          tone="neutral"
          size="sm"
          className={`ml-auto ${actionClassName}`}
          aria-label={bookmarkLabel}
          title={bookmarkLabel}
        >
          <BookmarkIcon />
          <AnimatedCount
            value={bookmarkCount}
            formatValue={formatCount}
            hideZero
            aria-hidden="true"
          />
        </Button>
      </div>
    </div>
  );
}
