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
}: {
  post: SafePost;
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
    <article
      ref={articleRef}
      className="min-w-0 space-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-5"
    >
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
          presentation={{ variant: 'feed' }}
          clamp={{ lines: 7, expanded, onExpandedChange }}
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
          <p className="line-clamp-5 text-sm leading-relaxed">{post.previewText}</p>
        )
      )}
      <PostItemViewActions
        scope={scope}
        post={post}
        language={language}
        store={viewStore}
      />
    </article>
  );
}
