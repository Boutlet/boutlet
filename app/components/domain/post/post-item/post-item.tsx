import { useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getSignalComposeTarget } from '~/lib/posts/compose/signal-compose';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { getPostBoutQuote } from '~/lib/posts/post-bout-presentation';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';
import { isWholePostPaywallLocked } from '~/lib/posts/whole-post-paywall';

import { PostBoutContextSection } from './components/post-bout-context';
import { PostDetailThreadHeader } from './components/post-detail-thread-header';
import {
  PostItemContent,
  type PostItemContentProps,
} from './components/post-item-content';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostParticipationGuide } from './components/post-participation-guide';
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
}: Omit<PostItemContentProps, 'header' | 'headerActions' | 'postPath'> & {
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
  const wholePostLocked = isWholePostPaywallLocked(
    post,
    resources.paywallsByPostId[post.id],
  );
  const isThreadDetail = !isFeed && (!!post.boutContext || !!getPostBoutQuote(post));
  const composeTarget = isFeed ? null : getSignalComposeTarget(post);
  const postPath = getLocalizedPostPath(post, isFeed ? uiLanguage : language, {
    paywallsByKey: {
      ...resources.lockedPaywallsByPostId[post.id],
      ...resources.paywallsByPostId[post.id],
    },
    now: seoSnapshotAt,
  });
  const navigation = usePostItemNavigation(post.id, isFeed, postPath);
  const headerActions = (
    <PostMoreMenu post={post} allowPin={allowPin} postPath={postPath} />
  );
  const actions = (
    <PostItemViewActions
      size={isFeed ? 'sm' : 'lg'}
      scope={scope}
      post={post}
      language={uiLanguage}
      store={viewStore}
      onCommentClick={onCommentClick}
    />
  );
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
          {post.title && !wholePostLocked
            ? ui('posts.valueViewPost_f3236', { p0: post.title })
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
        headerActions={headerActions}
        header={
          isThreadDetail ? (
            <PostDetailThreadHeader
              post={post}
              language={uiLanguage}
              snapshotAt={snapshotAt}
              actions={headerActions}
            />
          ) : undefined
        }
      />
      {!isThreadDetail && <PostBoutContextSection post={post} />}
      {composeTarget && post.boutContext && (
        <PostParticipationGuide
          context={post.boutContext}
          target={composeTarget}
          snapshotAt={snapshotAt}
        />
      )}
      {isFeed ? (
        actions
      ) : (
        <footer className="mt-12 space-y-3">
          <PostPublishedTime publishedAt={post.publishedAt} language={uiLanguage} />
          {actions}
        </footer>
      )}
    </article>
  );
}

/** Only details subscribe to the browser's local date/time preferences. */
function PostPublishedTime({
  publishedAt,
  language,
}: {
  publishedAt: string | null;
  language: string;
}) {
  const dates = useClientDateTime(language);
  if (!publishedAt || !Number.isFinite(Date.parse(publishedAt))) return null;
  return (
    <time
      data-slot="post-published-at"
      dateTime={publishedAt}
      title={dates.timeZone}
      className="block text-xs leading-5 text-muted-foreground"
    >
      {dates.format(publishedAt)}
    </time>
  );
}
