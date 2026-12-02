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
import { useUiLanguage } from '~/lib/i18n';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import { getPostOutlineText } from '~/lib/posts/post-outline';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';
import {
  getLockedWholePostPaywall,
  isWholePostPaywallLocked,
} from '~/lib/posts/whole-post-paywall';
import { getPostPublicAccess, POST_PAID_CONTENT_CLASS } from '~/lib/seo/post-access';

import { usePostTranslation } from '../hooks/use-post-translation';
import { getPostArticlePreview, getPostPreviewText } from '../utils/post-article-preview';
import { PostFeedHeader } from './post-feed-header';
import { PostItemHeader } from './post-item-header';
import { PostTranslationNotice } from './post-translation-notice';
import { PostWholePaywallCard } from './post-whole-paywall-card';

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
  /** Details can reuse the role card header without changing the document renderer. */
  header?: ReactNode;
  readTracking?: PostReadTracking;
  /** Response snapshot also used by the detail page's JSON-LD. */
  seoSnapshotAt?: number;
};

function documentSuppliesRoleTitle(
  document: PostDocumentV1 | null | undefined,
  title: string | null | undefined,
) {
  if (document?.version !== 1 || !Array.isArray(document.blocks)) return false;
  const expected = title?.replace(/\s+/gu, ' ').trim() ?? '';
  return document.blocks.some((block) => {
    if (block.type !== 'heading') return false;
    // An H1 is the document title. A lower heading is too when it repeats the metadata title.
    return (
      block.level === 1 ||
      (expected.length > 0 && getPostOutlineText(block.content) === expected)
    );
  });
}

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
  header,
  readTracking,
  seoSnapshotAt,
}: PostItemContentProps) {
  const uiLanguage = useUiLanguage();
  const [fallbackSnapshotAt] = useState(Date.now);
  const snapshotAt = seoSnapshotAt ?? fallbackSnapshotAt;
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [contentState, setContentState] = useState<ReadContentState>({
    ready: false,
    truncated: true,
    expanded: false,
  });
  const paywallsByKey = resources.paywallsByPostId[post.id];
  const lockedPaywallsByKey = resources.lockedPaywallsByPostId[post.id];
  const wholePostLocked = isWholePostPaywallLocked(post, paywallsByKey);
  const document = wholePostLocked
    ? null
    : (post.document?.structure as unknown as PostDocumentV1 | null);
  const { showOriginal, setShowOriginal, available } = usePostTranslation(
    post,
    language,
    'document',
    paywallsByKey,
  );
  const previewText = wholePostLocked
    ? ''
    : getPostPreviewText(post, showOriginal ? null : language);
  const localizedRoleTitle =
    !wholePostLocked &&
    post.type === 'ARTICLE' &&
    (post.boutContext?.role === 'BOUT' || post.boutContext?.role === 'MISSION') &&
    !documentSuppliesRoleTitle(document, post.title)
      ? getPostArticlePreview(post, language).title
      : null;
  const roleTitle = localizedRoleTitle
    ? showOriginal
      ? post.title?.trim()
      : localizedRoleTitle
    : null;
  const roleTitleTranslated = Boolean(
    localizedRoleTitle && localizedRoleTitle !== post.title?.trim(),
  );
  const publicAccess = getPostPublicAccess({
    accessMode: post.accessMode,
    document,
    paywallsByKey,
    lockedPaywallsByKey,
    now: snapshotAt,
  });
  const isPaidPost = post.accessMode === 'PREMIUM' && !publicAccess.isAccessibleForFree;
  const hasDocument = document?.version === 1 && Array.isArray(document.blocks);
  const renderedDocument = hasDocument ? (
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
        byKey: paywallsByKey,
        lockedByKey: lockedPaywallsByKey,
      }}
    />
  ) : null;
  return (
    <>
      {header ??
        (presentation === 'feed' ? (
          <PostFeedHeader
            post={post}
            language={uiLanguage}
            snapshotAt={snapshotAt}
            actions={headerActions}
          />
        ) : (
          <PostItemHeader post={post} language={uiLanguage} actions={headerActions} />
        ))}
      {!wholePostLocked && (available || roleTitleTranslated) && (
        <PostTranslationNotice
          sourceLanguage={post.lang}
          showOriginal={showOriginal}
          onToggle={() => setShowOriginal(!showOriginal)}
        />
      )}
      <PostPublicAccessContext value={{ snapshotAt, insidePaidRegion: isPaidPost }}>
        {roleTitle && (
          <h2
            data-slot="post-representative-title"
            lang={getPostTextLanguage(
              post.lang,
              language,
              !showOriginal && roleTitle !== post.title?.trim(),
            )}
            className={cn(
              'leading-snug font-semibold tracking-tight wrap-anywhere',
              presentation === 'feed' ? 'text-lg' : 'text-2xl t:text-3xl',
              presentation === 'feed' && !expanded && 'line-clamp-3',
            )}
          >
            {roleTitle}
          </h2>
        )}
        {wholePostLocked ? (
          <PostWholePaywallCard
            lockedPaywall={getLockedWholePostPaywall(post.id, lockedPaywallsByKey)}
            filesById={resources.filesById}
            language={language}
            presentation={presentation}
            snapshotAt={snapshotAt}
          />
        ) : hasDocument ? (
          isPaidPost ? (
            <section className={POST_PAID_CONTENT_CLASS}>{renderedDocument}</section>
          ) : (
            renderedDocument
          )
        ) : (
          previewText && (
            <p
              lang={getPostTextLanguage(post.lang, language, !showOriginal && available)}
              className={`${presentation === 'feed' ? 'line-clamp-5' : 'whitespace-pre-wrap'} text-sm leading-relaxed`}
            >
              {previewText}
            </p>
          )
        )}
      </PostPublicAccessContext>
      {readTracking && (
        <PostReadTracker
          post={post}
          body={body}
          state={contentState}
          tracking={readTracking}
          accessible={!wholePostLocked}
        />
      )}
    </>
  );
}
