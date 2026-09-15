import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { getTimeAgo } from '~/lib/date';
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
  const { language, data, expandThread } = usePostCommentsContent();
  return (
    <article
      aria-label={`${comment.author?.displayName ?? '사용자'}님의 ${reply ? '답글' : '댓글'}`}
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
              {comment.author?.displayName ?? '탈퇴한 사용자'}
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
            {comment.editedAt && <span className="text-muted-foreground">(수정됨)</span>}
          </div>
          {comment.status === 'ACTIVE' && <CommentMenu comment={comment} />}
        </div>
        {comment.status === 'ACTIVE' ? (
          <CommentBody content={comment.content} />
        ) : (
          <p className="py-1 text-sm text-muted-foreground">
            {comment.status === 'DELETED' ? '삭제된 댓글입니다.' : '숨겨진 댓글입니다.'}
          </p>
        )}
        {comment.pending && (
          <p role="status" className="mt-1 text-xs text-muted-foreground">
            보내는 중…
          </p>
        )}
        {comment.failed && (
          <div
            role="alert"
            className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-danger-text"
          >
            <span>{comment.error ?? '댓글을 전송하지 못했어요.'}</span>
            <Button
              size="xs"
              appearance="ghost"
              onClick={() => {
                if (comment.parentCommentId) expandThread(comment.parentCommentId);
                void data.retryCreate(comment.id);
              }}
            >
              다시 보내기
            </Button>
            <Button
              size="xs"
              appearance="ghost"
              tone="neutral"
              onClick={() => data.discardFailedCreate(comment.id)}
            >
              취소
            </Button>
          </div>
        )}
        {comment.status === 'ACTIVE' && <CommentActions comment={comment} />}
      </div>
    </article>
  );
}
