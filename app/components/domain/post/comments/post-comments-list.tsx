import { useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import type { CommentDTO } from '~/lib/posts/comments';

import { CommentItem } from './comment-item';
import { usePostCommentsContent } from './post-comments-context';

export function PostCommentsList({
  scrollElement = null,
  className,
  autoLoad = true,
}: {
  scrollElement?: HTMLElement | null;
  className?: string;
  autoLoad?: boolean;
}) {
  const { data } = usePostCommentsContent();
  const sentinel = useRef<HTMLDivElement>(null);
  const { loadMore, hasMore, loadingMore, error, comments } = data;
  useEffect(() => {
    const element = sentinel.current;
    if (!autoLoad || !scrollElement || !element || !hasMore || loadingMore || error)
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { root: scrollElement, rootMargin: '160px', threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollElement, autoLoad, hasMore, loadingMore, error, comments.length, loadMore]);
  return (
    <div className={cn('min-w-0', className)}>
      {(data.status === 'idle' || data.status === 'loading') && !data.comments.length ? (
        <div role="status" aria-label="댓글 불러오는 중" className="space-y-6 py-4">
          {[0, 1, 2].map((id) => (
            <div key={id} className="flex animate-pulse gap-3 motion-reduce:animate-none">
              <div className="size-8 rounded-full bg-neutral-soft" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 rounded bg-neutral-soft" />
                <div className="h-3 w-4/5 rounded bg-neutral-soft" />
                <div className="h-3 w-3/5 rounded bg-neutral-soft" />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {data.status === 'success' && !data.comments.length && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          아직 댓글이 없어요. 첫 댓글을 남겨보세요.
        </p>
      )}
      {!!data.comments.length && (
        <ol aria-label="댓글" className="space-y-6">
          {data.comments.map((comment) => (
            <li key={comment.id}>
              <CommentThread comment={comment} />
            </li>
          ))}
        </ol>
      )}
      {data.error && (
        <div
          role="alert"
          className="my-4 flex flex-wrap items-center gap-2 text-sm text-danger-text"
        >
          <span>{data.error}</span>
          <Button
            appearance="ghost"
            size="xs"
            onClick={() => {
              if (data.comments.length) void loadMore();
              else void data.refresh();
            }}
          >
            다시 시도
          </Button>
        </div>
      )}
      {data.hasMore && (
        <div ref={sentinel} className="flex justify-center pt-5">
          <Button
            appearance="ghost"
            tone="neutral"
            size="sm"
            loading={data.loadingMore}
            disabled={data.loadingMore}
            onClick={() => void data.loadMore()}
          >
            댓글 더 보기
          </Button>
        </div>
      )}
    </div>
  );
}
function CommentThread({ comment }: { comment: CommentDTO }) {
  const { data, expandedThreads, expandThread } = usePostCommentsContent();
  const page = data.repliesByParent[comment.id];
  const replies = page?.items ?? comment.replies;
  const isExpanded = expandedThreads.has(comment.id) || !!page?.loaded;
  const visible = isExpanded ? replies : replies.slice(0, 1);
  const hiddenCount = Math.max(0, comment.replyCount - visible.length);
  const hasMore = isExpanded ? (page?.hasMore ?? hiddenCount > 0) : hiddenCount > 0;
  const showMore = hasMore || (!isExpanded && replies.length > 1);
  return (
    <div>
      <CommentItem comment={comment} />
      {!!visible.length && (
        <ol
          aria-label="답글"
          className="mt-4 ml-4 space-y-4 border-l border-border-subtle pl-5"
        >
          {visible.map((reply) => (
            <li key={reply.id}>
              <CommentItem comment={reply} reply />
            </li>
          ))}
        </ol>
      )}
      {page?.error && (
        <p role="alert" className="mt-2 ml-9 text-xs text-danger-text">
          {page.error}
        </p>
      )}
      {(showMore || page?.error) && (
        <Button
          size="xs"
          appearance="ghost"
          className="mt-3 ml-9"
          loading={page?.loadingMore || page?.status === 'loading'}
          disabled={page?.loadingMore || page?.status === 'loading'}
          onClick={() => {
            expandThread(comment.id);
            if (!page?.loaded || page.hasMore || page.error)
              void data.loadReplies(comment.id);
          }}
        >
          {page?.error
            ? '답글 다시 불러오기'
            : hiddenCount > 0
              ? `답글 ${hiddenCount}개 더 보기`
              : '답글 더 보기'}
        </Button>
      )}
    </div>
  );
}
