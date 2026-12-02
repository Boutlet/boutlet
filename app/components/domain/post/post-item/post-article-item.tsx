import { useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import {
  readPostDescriptionI18n,
  readPostTitleI18n,
} from '~/components/domain/post/renderer/utils/post-document-i18n';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';
import {
  getLockedWholePostPaywall,
  isWholePostPaywallLocked,
} from '~/lib/posts/whole-post-paywall';
import { normalizeLocale } from '~/lib/utils';

import { PostArticleThumbnail } from './components/post-article-thumbnail';
import { PostBoutBadges } from './components/post-bout-badges';
import { PostBoutContextSection } from './components/post-bout-context';
import { PostItemHeader } from './components/post-item-header';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostPinnedLabel } from './components/post-pinned-label';
import { PostTranslationNotice } from './components/post-translation-notice';
import { PostWholePaywallCard } from './components/post-whole-paywall-card';
import { usePostItemExposure } from './hooks/use-post-item-exposure';
import { usePostItemNavigation } from './hooks/use-post-item-navigation';
import { usePostTranslation } from './hooks/use-post-translation';
import { postFeedItemSurfaceClassName } from './post-feed-item-class';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
  splitPostArticleLead,
} from './utils/post-article-preview';

export type PostArticleItemProps = {
  post: SafePost;
  pinned?: boolean;
  allowPin?: boolean;
  language: string;
  scope?: HomePostsScope;
  filesById?: HomePostsResources['filesById'];
  resources?: Pick<HomePostsResources, 'paywallsByPostId' | 'lockedPaywallsByPostId'>;
  refreshFiles?: () => Promise<void>;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  seoSnapshotAt?: number;
};

/** Article previews are feed cards; detail pages still render the full document. */
export function PostArticleItem({
  post,
  language,
  scope,
  filesById,
  resources,
  refreshFiles,
  viewStore,
  registerExposure,
  onCommentClick,
  pinned = false,
  allowPin = true,
  seoSnapshotAt,
}: PostArticleItemProps) {
  const ui = useUiTranslation();
  const [fallbackSnapshotAt] = useState(Date.now);
  const snapshotAt = seoSnapshotAt ?? fallbackSnapshotAt;
  const uiLanguage = useUiLanguage();
  const articleRef = usePostItemExposure(post, viewStore, registerExposure);
  const { showOriginal, setShowOriginal, available } = usePostTranslation(
    post,
    language,
    'preview',
  );
  const postPath = getLocalizedPostPath(
    post,
    uiLanguage,
    resources
      ? {
          paywallsByKey: {
            ...resources.lockedPaywallsByPostId[post.id],
            ...resources.paywallsByPostId[post.id],
          },
        }
      : undefined,
  );
  const navigation = usePostItemNavigation(post.id, true, postPath);
  const wholePostLocked = isWholePostPaywallLocked(
    post,
    resources?.paywallsByPostId[post.id],
  );
  const { title, description } = wholePostLocked
    ? { title: '', description: '' }
    : getPostArticlePreview(post, showOriginal ? null : language);
  const thumbnail = wholePostLocked ? null : getPostArticleThumbnail(post, filesById);
  const textOnly = !thumbnail;
  const { lead, remainder } =
    textOnly && !title
      ? splitPostArticleLead(description)
      : { lead: '', remainder: description };
  const descriptionLanguage = getPostTextLanguage(
    post.lang,
    language,
    !showOriginal &&
      !!readPostDescriptionI18n(post.i18n, normalizeLocale(language) ?? ''),
  );
  const translationNotice = available && (
    <PostTranslationNotice
      sourceLanguage={post.lang}
      showOriginal={showOriginal}
      onToggle={() => setShowOriginal(!showOriginal)}
    />
  );
  return (
    // The thumbnail/summary link supplies keyboard access to the delegated card surface.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <article
      ref={articleRef}
      data-post-id={post.id}
      data-post-type="ARTICLE"
      onClick={navigation.onClick}
      onAuxClick={navigation.onAuxClick}
      className={cn('min-w-0 overflow-hidden p-0 t:p-2', postFeedItemSurfaceClassName)}
    >
      {pinned && <PostPinnedLabel className="px-3 pt-2 pb-3" />}
      {thumbnail && (
        <Link
          to={navigation.to}
          tabIndex={-1}
          aria-hidden="true"
          className="block rounded-none t:rounded-xl"
        >
          <PostArticleThumbnail {...thumbnail} refreshFiles={refreshFiles} />
        </Link>
      )}
      {wholePostLocked ? (
        <div className="px-5 pt-5 t:px-3">
          <Link
            to={navigation.to}
            data-post-detail-link
            className="sr-only focus-visible:not-sr-only"
          >
            {ui('posts.readArticle_1f46e')}
          </Link>
          <PostWholePaywallCard
            lockedPaywall={getLockedWholePostPaywall(
              post.id,
              resources?.lockedPaywallsByPostId[post.id],
            )}
            filesById={filesById}
            language={language}
            presentation="feed"
            snapshotAt={snapshotAt}
          />
        </div>
      ) : (
        <div className={cn('space-y-2 px-5 pt-5 t:px-3', textOnly && 'space-y-3 t:pt-3')}>
          <PostBoutBadges context={post.boutContext} snapshotAt={snapshotAt} />
          {!textOnly && translationNotice}
          <Link
            to={navigation.to}
            aria-label={title || description || ui('posts.readArticle_1f46e')}
            className={cn(
              'block space-y-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              textOnly && 'space-y-3',
            )}
          >
            {title && (
              <h2
                lang={getPostTextLanguage(
                  post.lang,
                  language,
                  !showOriginal &&
                    !!readPostTitleI18n(post.i18n, normalizeLocale(language) ?? ''),
                )}
                className={cn(
                  'line-clamp-3 font-semibold tracking-tight wrap-anywhere',
                  textOnly ? 'text-[21px] text-balance break-keep' : 'text-lg',
                  'leading-snug',
                )}
              >
                {title}
              </h2>
            )}
            {lead && (
              <p
                data-slot="post-article-lead"
                lang={descriptionLanguage}
                className={cn(
                  'text-lg leading-snug font-semibold tracking-tight text-balance wrap-anywhere break-keep',
                  remainder ? 'line-clamp-3' : 'line-clamp-6',
                )}
              >
                {lead}
              </p>
            )}
            {remainder && (
              <p
                lang={descriptionLanguage}
                className={cn(
                  'wrap-anywhere text-foreground/75',
                  textOnly
                    ? 'line-clamp-6 text-[15px] leading-relaxed'
                    : 'line-clamp-3 text-sm leading-relaxed',
                )}
              >
                {remainder}
              </p>
            )}
            {!title && !description && (
              <h2 className="text-lg font-semibold">{ui('posts.readArticle_1f46e')}</h2>
            )}
          </Link>
          {textOnly && translationNotice}
        </div>
      )}
      <div className="space-y-4 px-5 pt-5 pb-3 t:px-3">
        <PostItemHeader
          post={post}
          language={uiLanguage}
          actions={<PostMoreMenu post={post} allowPin={allowPin} postPath={postPath} />}
        />
        <PostBoutContextSection post={post} />
        <PostItemViewActions
          post={post}
          language={uiLanguage}
          scope={scope}
          store={viewStore}
          onCommentClick={onCommentClick}
        />
      </div>
    </article>
  );
}
