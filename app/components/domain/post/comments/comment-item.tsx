import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import type { CommentDTO } from '~/lib/posts/comments';

import { CommentActions } from './comment-actions';
import { CommentAvatar } from './comment-avatar';
import { CommentBody } from './comment-body';
import { CommentMenu } from './comment-menu';
import { usePostCommentsContent } from './post-comments-context';

export function CommentItem({
  comment,
  reply = false,
  connectReplies = false,
}: {
  comment: CommentDTO;
  reply?: boolean;
  connectReplies?: boolean;
}) {
  const ui = useUiTranslation();
  const { language, data, expandThread } = usePostCommentsContent();
  return (
    <article
      aria-label={ui('comments.valueByValue_fa150', {
        p0: comment.author?.displayName ?? ui('comments.user'),
        p1: reply ? ui('comments.reply_3e69f') : ui('comments.comment_6d4e9'),
      })}
      className={cn(
        'grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2.5',
        reply && 'grid-cols-[1.75rem_minmax(0,1fr)]',
      )}
      data-comment-id={comment.id}
      data-list-item-id={`comment:${comment.id}`}
    >
      <div className="flex flex-col items-center self-stretch">
        <CommentAvatar author={comment.author} small={reply} />
        {connectReplies && (
          <span
            aria-hidden="true"
            className="mt-1 ml-4 w-px flex-1 self-start bg-border"
          />
        )}
      </div>
      <div className={cn('min-w-0', connectReplies && 'pb-4')}>
        <div className="mb-1 flex items-start justify-between gap-2">
          <div className="flex min-h-7 min-w-0 flex-wrap content-center items-baseline gap-x-1.5 gap-y-0.5 text-xs">
            <span className="truncate font-semibold text-foreground">
              {comment.author?.displayName ?? ui('comments.deletedAccount_bc788')}
            </span>
            {comment.author?.handle && (
              <span className="max-w-32 truncate text-muted-foreground">
                @{comment.author.handle}
              </span>
            )}
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <time
              dateTime={comment.createdAt}
              suppressHydrationWarning
              className="shrink-0 text-muted-foreground"
            >
              {getTimeAgo(comment.createdAt, language)}
            </time>
            {comment.editedAt && (
              <span className="text-muted-foreground">{ui('comments.edited_8e7ea')}</span>
            )}
          </div>
          {comment.status === 'ACTIVE' && <CommentMenu comment={comment} />}
        </div>
        {comment.status === 'ACTIVE' ? (
          <CommentBody content={comment.content} />
        ) : (
          <p className="py-1 text-sm text-muted-foreground">
            {comment.status === 'DELETED'
              ? ui('comments.thisCommentWasDeleted_dc780')
              : ui('comments.thisCommentIsHidden_565f4')}
          </p>
        )}
        {comment.pending && (
          <p role="status" className="mt-1 text-xs text-muted-foreground">
            {ui('comments.sending_68b31')}
          </p>
        )}
        {comment.failed && (
          <div
            role="alert"
            className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-danger-text"
          >
            <span>{comment.error ?? ui('comments.weCouldnTSendYourComment_62a04')}</span>
            <Button
              size="xs"
              appearance="ghost"
              onClick={() => {
                if (comment.parentCommentId) expandThread(comment.parentCommentId);
                void data.retryCreate(comment.id);
              }}
            >
              {ui('comments.trySendingAgain_6523c')}
            </Button>
            <Button
              size="xs"
              appearance="ghost"
              tone="neutral"
              onClick={() => data.discardFailedCreate(comment.id)}
            >
              {ui('comments.cancel_19b2d')}
            </Button>
          </div>
        )}
        {comment.status === 'ACTIVE' && <CommentActions comment={comment} />}
      </div>
    </article>
  );
}
