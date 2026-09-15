import type { ReactNode } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { PostDocumentRenderer } from '~/components/domain/post/renderer';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { getTimeAgo } from '~/lib/date';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';

export type PostItemContentProps = {
  post: SafePost;
  language: string;
  resources: HomePostsPage['resources'];
  refreshFiles: () => Promise<void>;
  presentation?: 'feed' | 'article';
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  headerActions?: ReactNode;
};

/** Shared author information and document, without card decoration or actions. */
export function PostItemContent({
  post,
  language,
  resources,
  refreshFiles,
  presentation = 'feed',
  expanded,
  onExpandedChange,
  headerActions,
}: PostItemContentProps) {
  const author = post.author;
  const avatarRenderCache = author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | null
    | undefined;
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  return (
    <>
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
        {headerActions}
      </div>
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
    </>
  );
}
