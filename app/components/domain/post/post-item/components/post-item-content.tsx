import { type ReactNode, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import {
  PostReadTracker,
  type PostReadTracking,
} from '~/components/domain/post/post-read-tracker';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import { getPostContentTranslation } from '~/components/domain/post/renderer/utils/post-document-i18n';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';

import { usePostTranslation } from '../hooks/use-post-translation';
import { getPostPreviewText } from '../utils/post-article-preview';
import { PostItemHeader } from './post-item-header';
import { PostTranslationNotice } from './post-translation-notice';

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
  const { showOriginal, setShowOriginal, available } = usePostTranslation(
    post,
    language,
    'document',
    resources.paywallsByPostId[post.id],
  );
  const previewText = getPostPreviewText(post, showOriginal ? null : language);
  return (
    <>
      <PostItemHeader post={post} language={language} actions={headerActions} />
      {available && (
        <PostTranslationNotice
          sourceLanguage={post.lang}
          showOriginal={showOriginal}
          onToggle={() => setShowOriginal(!showOriginal)}
        />
      )}
      {document?.version === 1 && Array.isArray(document.blocks) ? (
        <PostDocumentRenderer
          document={document}
          translation={getPostContentTranslation(post, language, showOriginal)}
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
        previewText && (
          <p
            className={`${presentation === 'feed' ? 'line-clamp-5' : 'whitespace-pre-wrap'} text-sm leading-relaxed`}
          >
            {previewText}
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
