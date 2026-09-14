import type { SafePost } from '~/common/types/data.types';
import { BookmarkIcon, CommentIcon, ReactionIcon, ViewIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';

import {
  formatPostCount,
  getTopPostReactions,
  normalizePostCount,
} from './post-item-stats';

type PostItemActionsProps = {
  post: Pick<
    SafePost,
    'commentCount' | 'reactionCount' | 'readCount' | 'bookmarkCount' | 'reactions'
  >;
};

const actionClassName =
  'gap-1 px-1 text-xs font-normal tabular-nums text-muted-foreground hover:text-foreground [--button-icon-size:1.125rem]';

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
  const readLabel =
    readCount > 0 ? `조회수 ${readCount.toLocaleString('en')}회` : '조회수';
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
            {commentCount > 0 && <span>{formatPostCount(commentCount)}</span>}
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
                className="inline-flex items-center gap-0.5 text-base leading-none"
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
            {reactionCount > 0 && <span>{formatPostCount(reactionCount)}</span>}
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
            {readCount > 0 && <span>{formatPostCount(readCount)}</span>}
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
          {bookmarkCount > 0 && <span>{formatPostCount(bookmarkCount)}</span>}
        </Button>
      </div>
    </div>
  );
}
