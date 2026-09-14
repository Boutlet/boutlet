import type { SafePost } from '~/common/types/data.types';
import { BookmarkIcon, CommentIcon, ReactionIcon, ViewIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';

import {
  formatPostCount,
  getTopPostReactions,
  normalizePostCount,
} from '../utils/post-item-stats';

type PostItemActionsProps = {
  post: Pick<
    SafePost,
    'commentCount' | 'reactionCount' | 'readCount' | 'bookmarkCount' | 'reactions'
  >;
};

const actionClassName =
  'gap-1 px-1.5 text-xs font-normal tabular-nums text-muted-foreground hover:text-foreground [--button-icon-size:1.125rem]';

export default function PostItemActions({ post }: PostItemActionsProps) {
  const commentCount = normalizePostCount(post.commentCount);
  const reactionCount = normalizePostCount(post.reactionCount);
  // readCount is the public read total; viewCount measures impressions.
  const readCount = normalizePostCount(post.readCount);
  const bookmarkCount = normalizePostCount(post.bookmarkCount);
  const topReactions = getTopPostReactions(post.reactions);
  const commentLabel =
    commentCount > 0 ? `댓글 ${commentCount.toLocaleString('en')}개` : '댓글';
  const reactionLabel =
    reactionCount > 0 ? `반응 ${reactionCount.toLocaleString('en')}개` : '반응 추가';
  const readLabel = `조회수 ${readCount.toLocaleString('en')}회`;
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
              formatValue={formatPostCount}
              hideZero
              aria-hidden="true"
            />
          </Button>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className={actionClassName}
            aria-label={reactionLabel}
            title={reactionLabel}
          >
            {topReactions.length > 0 ? (
              <span
                aria-hidden="true"
                className="inline-flex items-center gap-0.75 text-base leading-none"
              >
                {topReactions.map(({ kind, emoji, label, count }, index) => (
                  <span
                    key={kind}
                    title={`${label} ${count.toLocaleString('en')}개`}
                    className={
                      index === 2 ? 'hidden @min-[320px]:inline-flex' : 'inline-flex'
                    }
                  >
                    {emoji}
                  </span>
                ))}
              </span>
            ) : (
              <ReactionIcon />
            )}
            <AnimatedCount
              value={reactionCount}
              formatValue={formatPostCount}
              hideZero
              aria-hidden="true"
            />
          </Button>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className={actionClassName}
            aria-label={readLabel}
            title={readLabel}
          >
            <ViewIcon />
            <AnimatedCount
              value={readCount}
              formatValue={formatPostCount}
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
            formatValue={formatPostCount}
            hideZero
            aria-hidden="true"
          />
        </Button>
      </div>
    </div>
  );
}
