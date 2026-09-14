import { useLayoutEffect, useRef } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { getTimeAgo } from '~/lib/date';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type { PostViewStore } from '~/lib/posts/views/post-view-store';
import type { RegisterPostExposure } from '~/lib/posts/views/use-post-views';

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
}: {
  post: SafePost;
  presentation?: 'feed' | 'article';
  onOpenComments?: (trigger: HTMLElement) => void;
  onCommentClick?: (trigger: HTMLButtonElement) => void;
  scope?: HomePostsScope;
  viewStore?: PostViewStore;
  registerExposure?: RegisterPostExposure;
  language: string;
  resources: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const articleRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article || !viewStore || !registerExposure) return;
    return registerExposure(article, () => {
      viewStore.expose(post.id, post.viewCount);
    });
  }, [post.id, post.viewCount, viewStore, registerExposure]);
  const author = post.author;
  const avatarRenderCache = author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | null
    | undefined;
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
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
      <div className="flex items-center gap-3">
        <Avatar
          size="sm"
          src={
            avatarRenderCache?.derivatives?.md?.url ||
            avatarRenderCache?.original?.url ||
            undefined
          }
          alt=""
          fallback={
            avatarRenderCache?.original?.blurhash ? (
              <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
            ) : (
              (author?.displayName?.slice(0, 1) ?? '?')
            )
          }
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-medium">
            {author?.displayName ?? '사용자'}
            <span className="ml-2 font-normal text-muted-foreground">
              {author?.handle ? `@${author.handle}` : ''}
            </span>
          </p>
          {(post.channel || post.publishedAt) && (
            <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              {post.channel && <span className="truncate">{post.channel.name}</span>}
              {post.channel && post.publishedAt && (
                <span aria-hidden="true" className="shrink-0">
                  ·
                </span>
              )}
              {post.publishedAt && (
                <time
                  dateTime={post.publishedAt}
                  // The relative label can cross a minute boundary during hydration.
                  suppressHydrationWarning
                  className="shrink-0 whitespace-nowrap"
                >
                  {getTimeAgo(post.publishedAt, language)}
                </time>
              )}
            </p>
          )}
        </div>
      </div>
      {/* {post.title && (
        <h2 className="text-lg font-semibold wrap-break-word">{post.title}</h2>
      )} */}
      {document?.version === 1 && Array.isArray(document.blocks) ? (
        <PostDocumentRenderer
          document={document}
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
