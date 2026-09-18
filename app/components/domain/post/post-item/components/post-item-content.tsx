import { type ReactNode, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import {
  PostReadTracker,
  type PostReadTracking,
} from '~/components/domain/post/post-read-tracker';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';

import { PostItemHeader } from './post-item-header';

export type PostItemContentProps = {
  post: SafePost;
  language: string;
  resources: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
  presentation?: 'feed' | 'article';
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  headerActions?: ReactNode;
  readTracking?: PostReadTracking;
};

/** Shared author information and document, without card decoration or actions. */
export function PostItemContent({
  post,
  language,
  resources,
  refreshFiles,
  presentation = 'feed',
  expanded,
  onExpandedChange,
  headerActions,
  readTracking,
}: PostItemContentProps) {
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [contentState, setContentState] = useState<ReadContentState>({
    ready: false,
    truncated: true,
    expanded: false,
  });
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  return (
    <>
      <PostItemHeader post={post} language={language} actions={headerActions} />
      {document?.version === 1 && Array.isArray(document.blocks) ? (
        <PostDocumentRenderer
          document={document}
          bodyRef={readTracking ? setBody : undefined}
          onContentStateChange={readTracking ? setContentState : undefined}
          presentation={{ variant: presentation }}
          clamp={
            presentation === 'feed' ? { lines: 7, expanded, onExpandedChange } : undefined
          }
          assets={{
            filesById: resources.filesById,
            codeHtmlsById: resources.codeHtmlsByPostId[post.id],
          }}
          media={{ onRefreshFile: refreshFiles }}
          paywall={{
            byKey: resources.paywallsByPostId[post.id],
            lockedByKey: resources.lockedPaywallsByPostId[post.id],
          }}
        />
      ) : (
        post.previewText && (
          <p
            className={`${presentation === 'feed' ? 'line-clamp-5' : 'whitespace-pre-wrap'} text-sm leading-relaxed`}
          >
            {post.previewText}
          </p>
        )
      )}
      {readTracking && (
        <PostReadTracker
          post={post}
          body={body}
          state={contentState}
          tracking={readTracking}
          accessible={
            post.accessMode !== 'PREMIUM' ||
            Object.values(resources.paywallsByPostId[post.id] ?? {}).some(
              (paywall) => paywall.scope === 'POST',
            )
          }
        />
      )}
    </>
  );
}
