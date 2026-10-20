import { useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import { RewardSubmissionClosedNotice } from '~/components/domain/post/reward-submission-closed-notice';
import { SignalIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useRewardSubmissionClosed } from '~/hooks/use-reward-submission-state';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getSignalComposeTarget,
  signalComposePath,
} from '~/lib/posts/compose/signal-compose';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { getPostBoutQuote } from '~/lib/posts/post-bout-presentation';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';
import { postRewardSubmissionSource } from '~/lib/posts/reward-submission-state';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import { PostBoutContextSection } from './components/post-bout-context';
import { PostDetailThreadHeader } from './components/post-detail-thread-header';
import {
  PostItemContent,
  type PostItemContentProps,
} from './components/post-item-content';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostPinnedLabel } from './components/post-pinned-label';
import { PostRewardConditions } from './components/post-reward-conditions';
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
  const isThreadDetail = !isFeed && (!!post.boutContext || !!getPostBoutQuote(post));
  const composeTarget = isFeed ? null : getSignalComposeTarget(post);
  const rewardSubmissionsClosed = useRewardSubmissionClosed(
    isFeed ? null : postRewardSubmissionSource(post.boutContext),
    snapshotAt,
  );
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
          {post.title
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
      {composeTarget && (
        <div
          data-slot="post-detail-participation"
          data-no-post-open
          className="space-y-4 pt-8"
        >
          {rewardSubmissionsClosed && <RewardSubmissionClosedNotice />}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              nativeButton={false}
              render={<Link to={signalComposePath(composeTarget)} />}
              appearance="outline"
              tone="brand"
              size="lg"
            >
              <SignalIcon aria-hidden="true" />
              {ui('editor.writeContribution')}
            </Button>
            {post.boutContext && (
              <PostRewardConditions context={post.boutContext} snapshotAt={snapshotAt} />
            )}
          </div>
        </div>
      )}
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
