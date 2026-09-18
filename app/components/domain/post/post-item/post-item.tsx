import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import {
  PostItemContent,
  type PostItemContentProps,
} from './components/post-item-content';
import PostItemViewActions from './components/post-item-view-actions';
import { PostMoreMenu } from './components/post-more-menu';
import { PostPinnedLabel } from './components/post-pinned-label';
import { usePostItemExposure } from './hooks/use-post-item-exposure';
import { usePostItemNavigation } from './hooks/use-post-item-navigation';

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
}: Omit<PostItemContentProps, 'headerActions'> & {
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  pinned?: boolean;
  allowPin?: boolean;
  scope?: HomePostsScope;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
}) {
  const articleRef = usePostItemExposure(post, viewStore, registerExposure);
  const isFeed = presentation === 'feed';
  const navigation = usePostItemNavigation(post.id, isFeed);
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
        isFeed &&
          'cursor-pointer rounded-2xl border border-border-subtle bg-surface-raised has-[[data-post-detail-link]:focus-visible]:ring-2 has-[[data-post-detail-link]:focus-visible]:ring-ring',
      )}
    >
      {isFeed && (
        <Link to={navigation.to} data-post-detail-link className="sr-only">
          {post.title ? `${post.title} — 포스트 상세 보기` : '포스트 상세 보기'}
        </Link>
      )}
      {pinned && <PostPinnedLabel />}
      <PostItemContent
        post={post}
        language={language}
        resources={resources}
        refreshFiles={refreshFiles}
        presentation={presentation}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        readTracking={
          scope
            ? { viewerId: scope.viewerId, surface: isFeed ? 'feed' : 'detail' }
            : undefined
        }
        headerActions={<PostMoreMenu post={post} allowPin={allowPin} />}
      />
      <PostItemViewActions
        size={isFeed ? 'sm' : 'lg'}
        scope={scope}
        post={post}
        language={language}
        store={viewStore}
        onCommentClick={onCommentClick}
      />
    </article>
  );
}
