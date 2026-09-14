import { useLayoutEffect, useRef } from 'react';

import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

import {
  PostItemContent,
  type PostItemContentProps,
} from './components/post-item-content';
import PostItemViewActions from './components/post-item-view-actions';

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
  onOpenComments,
  onCommentClick,
}: PostItemContentProps & {
  onOpenComments?: (trigger: HTMLElement) => void;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  scope?: HomePostsScope;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
}) {
  const articleRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article || !viewStore || !registerExposure) return;
    return registerExposure(article, () => {
      viewStore.expose(post.id, post.viewCount);
    });
  }, [post.id, post.viewCount, viewStore, registerExposure]);
  return (
    // Pointer delegation is paired with a real keyboard-accessible open button below.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <article
      ref={articleRef}
      data-post-id={post.id}
      data-list-item-id={presentation === 'article' ? `post:${post.id}` : undefined}
      tabIndex={onOpenComments ? -1 : undefined}
      aria-label={onOpenComments ? '포스트와 댓글 보기' : undefined}
      onClick={
        onOpenComments
          ? (event) => {
              if (event.defaultPrevented || window.getSelection()?.isCollapsed === false)
                return;
              const target = event.target;
              if (
                target instanceof Element &&
                target.closest(
                  'a,button,input,textarea,select,summary,[role="button"],[data-no-post-open],img,video,pre,code',
                )
              )
                return;
              onOpenComments(event.currentTarget);
            }
          : undefined
      }
      className="min-w-0 space-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-5"
    >
      {onOpenComments && (
        <button
          type="button"
          className="sr-only focus:not-sr-only"
          onClick={(event) => onOpenComments(event.currentTarget)}
        >
          포스트와 댓글 보기
        </button>
      )}
      <PostItemContent
        post={post}
        language={language}
        resources={resources}
        refreshFiles={refreshFiles}
        presentation={presentation}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
      />
      <PostItemViewActions
        scope={scope}
        post={post}
        language={language}
        store={viewStore}
        onCommentClick={onCommentClick}
      />
    </article>
  );
}
