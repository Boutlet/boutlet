import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { useUiTranslation } from '~/lib/i18n';
import { getPostBoutQuote } from '~/lib/posts/post-bout-presentation';

import { PostFeedHeader } from './post-feed-header';
import { PostQuotePreview } from './post-quote-preview';
import { PostRewardConditions } from './post-reward-conditions';

/** A source connects to the role badge; speaker attribution and the body stay full-width. */
export function PostDetailThreadHeader({
  post,
  language,
  snapshotAt,
  actions,
}: {
  post: SafePost;
  language: string;
  snapshotAt: number;
  actions?: ReactNode;
}) {
  const ui = useUiTranslation();
  const quote = getPostBoutQuote(post);
  return (
    <div data-slot="post-detail-thread-header" className="min-w-0">
      {quote && (
        <section
          data-slot="post-detail-reference"
          data-no-post-open
          aria-label={ui('posts.boutContext')}
          className="min-w-0"
        >
          <PostQuotePreview quote={quote} showRoleIcon />
        </section>
      )}
      <div className={cn('relative min-w-0', quote && 'mt-7')}>
        {quote && (
          <span
            data-slot="post-detail-thread-line"
            aria-hidden="true"
            className="pointer-events-none absolute -top-7 left-4 h-7 w-0.5 -translate-x-1/2 bg-border-subtle"
          />
        )}
        <PostFeedHeader
          post={post}
          language={language}
          snapshotAt={snapshotAt}
          actions={actions}
          roleAccessory={
            post.boutContext ? (
              <PostRewardConditions context={post.boutContext} />
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
