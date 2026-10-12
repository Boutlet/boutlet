import { useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { getPostBoutBody } from '~/lib/posts/post-bout-presentation';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import { PostBoutContextSection } from './components/post-bout-context';
import {
  PostItemContent,
  type PostItemContentProps,
} from './components/post-item-content';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostPinnedLabel } from './components/post-pinned-label';
import { usePostItemExposure } from './hooks/use-post-item-exposure';
import { usePostItemNavigation } from './hooks/use-post-item-navigation';
import {
  postFeedItemMediaBleedClassName,
  postFeedItemSurfaceClassName,
  postItemCarouselGutterClassName,
} from './post-feed-item-class';

export default function PostItem({
  post,
  scope,
  language,
  resources,
  refreshFiles,
  expanded,
  onExpandedChange,
  viewStore,
  registerExposure,
  presentation = 'feed',
  onCommentClick,
  pinned = false,
  allowPin = true,
  seoSnapshotAt,
}: Omit<PostItemContentProps, 'headerActions' | 'postPath'> & {
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  pinned?: boolean;
  allowPin?: boolean;
  scope?: HomePostsScope;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
}) {
  const ui = useUiTranslation();
  const [fallbackSnapshotAt] = useState(Date.now);
  const snapshotAt = seoSnapshotAt ?? fallbackSnapshotAt;
  const uiLanguage = useUiLanguage();
  const articleRef = usePostItemExposure(post, viewStore, registerExposure);
  const isFeed = presentation === 'feed';
  const boutBody = isFeed ? getPostBoutBody(post) : null;
  const postPath = getLocalizedPostPath(post, isFeed ? uiLanguage : language, {
    paywallsByKey: {
      ...resources.lockedPaywallsByPostId[post.id],
      ...resources.paywallsByPostId[post.id],
    },
    now: seoSnapshotAt,
  });
  const navigation = usePostItemNavigation(post.id, isFeed, postPath);
  return (
    // The detail link provides keyboard access; delegation covers the remaining card surface.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <article
      ref={articleRef}
      data-post-id={post.id}
      data-list-item-id={presentation === 'article' ? `post:${post.id}` : undefined}
      onClick={navigation.onClick}
      onAuxClick={navigation.onAuxClick}
      className={cn(
        'min-w-0 space-y-4 p-5',
        postItemCarouselGutterClassName,
        isFeed && '[&>[data-slot=post-feed-header][data-author-presentation=NONE]]:mb-2',
        isFeed && postFeedItemSurfaceClassName,
        isFeed && postFeedItemMediaBleedClassName,
      )}
    >
      {isFeed && (
        <Link to={navigation.to} data-post-detail-link className="sr-only">
          {boutBody?.title || post.title
            ? ui('posts.valueViewPost_f3236', { p0: boutBody?.title || post.title || '' })
            : ui('posts.viewPost_40a36')}
        </Link>
      )}
      {pinned && <PostPinnedLabel />}
      <PostItemContent
        post={post}
        language={language}
        seoSnapshotAt={snapshotAt}
        resources={resources}
        refreshFiles={refreshFiles}
        presentation={presentation}
        postPath={postPath}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        readTracking={
          scope
            ? { viewerId: scope.viewerId, surface: isFeed ? 'feed' : 'detail' }
            : undefined
        }
        headerActions={
          <PostMoreMenu post={post} allowPin={allowPin} postPath={postPath} />
        }
      />
      {isFeed && <PostBoutContextSection post={post} filesById={resources.filesById} />}
      <PostItemViewActions
        size={isFeed ? 'sm' : 'lg'}
        scope={scope}
        post={post}
        language={uiLanguage}
        store={viewStore}
        onCommentClick={onCommentClick}
        className={cn({ 'mt-12': !isFeed })}
      />
    </article>
  );
}
