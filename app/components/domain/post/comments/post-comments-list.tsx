import { useEffect, useRef } from 'react';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { CommentModerationProvider } from './comment-moderation-provider';
import { CommentThread } from './comment-thread';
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
  const ui = useUiTranslation();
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
    <CommentModerationProvider>
      <div className={cn('min-w-0', className)}>
        {(data.status === 'idle' || data.status === 'loading') &&
        !data.comments.length ? (
          <div
            role="status"
            aria-label={ui('comments.loadingComments_df4f0')}
            className="space-y-6 py-4"
          >
            {[0, 1, 2].map((id) => (
              <div
                key={id}
                className="flex animate-pulse gap-3 motion-reduce:animate-none"
              >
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
            {ui('comments.noCommentsYetStartTheConversation_69fab')}
          </p>
        )}
        {!!data.comments.length && (
          <ol aria-label={ui('comments.comment_6d4e9')} className="space-y-6">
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
              {ui('comments.tryAgain_0c767')}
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
              {ui('comments.moreComments_e5d14')}
            </Button>
          </div>
        )}
      </div>
    </CommentModerationProvider>
  );
}
