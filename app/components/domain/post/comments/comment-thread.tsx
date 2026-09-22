import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import type { CommentDTO } from '~/lib/posts/comments';

import { CommentItem } from './comment-item';
import { usePostCommentsContent } from './post-comments-context';

export function CommentThread({ comment }: { comment: CommentDTO }) {
  const ui = useUiTranslation();
  const { data, expandedThreads, expandThread } = usePostCommentsContent();
  const page = data.repliesByParent[comment.id];
  const replies = page?.items ?? comment.replies;
  const isExpanded = expandedThreads.has(comment.id);
  const visible = isExpanded ? replies : replies.slice(0, 1);
  const hiddenCount = Math.max(
    0,
    Math.max(comment.replyCount, replies.length) - visible.length,
  );
  const hasMore = isExpanded
    ? (page?.hasMore ?? hiddenCount > 0)
    : hiddenCount > 0 || !!page?.hasMore;
  const showMore = hasMore || !!page?.error;
  const loading = page?.loadingMore || page?.status === 'loading';
  const hasThread = visible.length > 0 || showMore || loading;

  return (
    <div>
      <CommentItem comment={comment} connectReplies={hasThread} />
      {!!visible.length && (
        <ol aria-label={ui('comments.reply_3e69f')} className="ml-4">
          {visible.map((reply, index) => {
            const hasNextReply = index < visible.length - 1;
            const continueRail = hasNextReply || showMore || loading;
            return (
              <li key={reply.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)]">
                {/* Grid overlays the branch and rail; row height follows the reply. */}
                <div
                  aria-hidden="true"
                  className="grid grid-cols-1 grid-rows-[0.875rem_1fr]"
                >
                  {continueRail && (
                    <span className="col-start-1 row-span-2 row-start-1 border-l border-border" />
                  )}
                  <span className="col-start-1 row-start-1 mr-1 rounded-bl-xl border-b border-l border-border" />
                </div>
                <div className={cn('min-w-0', hasNextReply && 'pb-4')}>
                  <CommentItem comment={reply} reply />
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {(showMore || loading) && (
        <div className="ml-4">
          <div aria-hidden="true" className="h-3 border-l border-dashed border-border" />
          <Button
            size="xs"
            appearance="ghost"
            className="h-auto justify-start rounded-sm px-0 py-1"
            aria-expanded={isExpanded}
            loading={loading}
            disabled={loading}
            onClick={() => {
              expandThread(comment.id);
              // Reveal cached replies first; pagination only advances on the next click.
              if (
                !page?.loaded ||
                page.error ||
                (page.hasMore && (isExpanded || replies.length <= visible.length))
              )
                void data.loadReplies(comment.id);
            }}
          >
            {page?.error
              ? ui('comments.reloadReplies_3d0a8')
              : hiddenCount > 0
                ? ui('comments.showValueMoreReplies_a6a88', { p0: hiddenCount })
                : ui('comments.showMoreReplies_82b29')}
          </Button>
          {page?.error && (
            <p role="alert" className="mt-1 text-xs text-danger-text">
              {page.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
