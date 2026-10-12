import { type ReactNode, useState } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import {
  PostReadTracker,
  type PostReadTracking,
} from '~/components/domain/post/post-read-tracker';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import { PostPublicAccessContext } from '~/components/domain/post/renderer/components/post-public-access-context';
import { getPostContentTranslation } from '~/components/domain/post/renderer/utils/post-document-i18n';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import { getPostBoutBody } from '~/lib/posts/post-bout-presentation';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';
import { getPostPublicAccess, POST_PAID_CONTENT_CLASS } from '~/lib/seo/post-access';

import { usePostTranslation } from '../hooks/use-post-translation';
import { getPostArticlePreview, getPostPreviewText } from '../utils/post-article-preview';
import { PostBoutBodyPreview } from './post-bout-body-preview';
import { PostFeedHeader } from './post-feed-header';
import { PostItemHeader } from './post-item-header';
import { PostTranslationNotice } from './post-translation-notice';

export type PostItemContentProps = {
  post: SafePost;
  language: string;
  resources: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
  presentation?: 'feed' | 'article';
  /** PostItem supplies its locale- and access-aware detail path for feed widget links. */
  postPath?: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  headerActions?: ReactNode;
  readTracking?: PostReadTracking;
  /** Response snapshot also used by the detail page's JSON-LD. */
  seoSnapshotAt?: number;
};

/** Shared author information and document, without card decoration or actions. */
export function PostItemContent({
  post,
  language,
  resources,
  refreshFiles,
  presentation = 'feed',
  postPath,
  expanded,
  onExpandedChange,
  headerActions,
  readTracking,
  seoSnapshotAt,
}: PostItemContentProps) {
  const ui = useUiTranslation();
  const uiLanguage = useUiLanguage();
  const [fallbackSnapshotAt] = useState(Date.now);
  const snapshotAt = seoSnapshotAt ?? fallbackSnapshotAt;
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
  const boutBody = presentation === 'feed' ? getPostBoutBody(post) : null;
  const previewText = getPostPreviewText(post, showOriginal ? null : language);
  const localizedMissionTitle =
    presentation === 'feed' &&
    post.type === 'ARTICLE' &&
    post.boutContext?.role === 'MISSION'
      ? getPostArticlePreview(post, language).title
      : null;
  const missionTitle = localizedMissionTitle
    ? showOriginal
      ? post.title?.trim()
      : localizedMissionTitle
    : null;
  const missionTitleTranslated = Boolean(
    localizedMissionTitle && localizedMissionTitle !== post.title?.trim(),
  );
  const publicAccess = getPostPublicAccess({
    accessMode: post.accessMode,
    document,
    paywallsByKey: resources.paywallsByPostId[post.id],
    lockedPaywallsByKey: resources.lockedPaywallsByPostId[post.id],
    now: snapshotAt,
  });
  const isPaidPost = post.accessMode === 'PREMIUM' && !publicAccess.isAccessibleForFree;
  const hasDocument = document?.version === 1 && Array.isArray(document.blocks);
  const renderedDocument =
    hasDocument && !boutBody ? (
      <PostDocumentRenderer
        document={document}
        translation={getPostContentTranslation(post, language, showOriginal)}
        bodyRef={readTracking ? setBody : undefined}
        onContentStateChange={readTracking ? setContentState : undefined}
        presentation={{
          variant: presentation,
          feedEmbedLinkTo: presentation === 'feed' ? postPath : undefined,
        }}
        clamp={
          presentation === 'feed' ? { lines: 7, expanded, onExpandedChange } : undefined
        }
        assets={{
          filesById: resources.filesById,
          linkPreviewsById: resources.linkPreviewsById,
          codeHtmlsById: resources.codeHtmlsByPostId[post.id],
        }}
        media={{ onRefreshFile: refreshFiles }}
        paywall={{
          byKey: resources.paywallsByPostId[post.id],
          lockedByKey: resources.lockedPaywallsByPostId[post.id],
        }}
      />
    ) : null;
  return (
    <>
      {presentation === 'feed' ? (
        <PostFeedHeader
          post={post}
          language={uiLanguage}
          snapshotAt={snapshotAt}
          actions={headerActions}
        />
      ) : (
        <PostItemHeader post={post} language={uiLanguage} actions={headerActions} />
      )}
      {(available || missionTitleTranslated) && !boutBody && (
        <PostTranslationNotice
          sourceLanguage={post.lang}
          showOriginal={showOriginal}
          onToggle={() => setShowOriginal(!showOriginal)}
        />
      )}
      {boutBody ? (
        <PostBoutBodyPreview
          body={boutBody}
          expanded={expanded}
          onExpandedChange={onExpandedChange}
        />
      ) : (
        <PostPublicAccessContext value={{ snapshotAt, insidePaidRegion: isPaidPost }}>
          {missionTitle && (
            <h2
              data-slot="post-mission-title"
              lang={getPostTextLanguage(
                post.lang,
                language,
                !showOriginal && missionTitle !== post.title?.trim(),
              )}
              className={cn(
                'text-lg leading-snug font-semibold tracking-tight wrap-anywhere',
                !expanded && 'line-clamp-3',
              )}
            >
              {missionTitle}
            </h2>
          )}
          {hasDocument ? (
            isPaidPost ? (
              <section className={POST_PAID_CONTENT_CLASS}>{renderedDocument}</section>
            ) : (
              renderedDocument
            )
          ) : (
            <>
              {previewText && (
                <p
                  lang={getPostTextLanguage(
                    post.lang,
                    language,
                    !showOriginal && available,
                  )}
                  className={`${presentation === 'feed' ? 'line-clamp-5' : 'whitespace-pre-wrap'} text-sm leading-relaxed`}
                >
                  {previewText}
                </p>
              )}
              {isPaidPost && presentation === 'article' && (
                <section className={POST_PAID_CONTENT_CLASS}>
                  <p className="text-sm text-muted-foreground">
                    {ui('wallet.legacyPaywalledContent')}
                  </p>
                </section>
              )}
            </>
          )}
        </PostPublicAccessContext>
      )}
      {readTracking && !boutBody && (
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
