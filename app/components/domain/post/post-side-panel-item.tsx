import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';
import { getLocalizedPostPath } from '~/lib/posts/post-localized-path';

type PostSidePanelItemProps = {
  post: SafePost;
  resources: HomePostsResources;
  language?: string;
  refreshFiles?: () => Promise<void>;
  metadataLabel?: string;
  showAuthor?: boolean;
};

export function PostSidePanelItem({
  post,
  resources,
  language = 'en',
  refreshFiles,
  metadataLabel,
  showAuthor,
}: PostSidePanelItemProps) {
  const ui = useUiTranslation();
  const showMetadataAuthor = showAuthor ?? getPostAuthorPresentation(post) === 'PROFILE';
  const preview = getPostArticlePreview(post, language);
  const thumbnail = getPostArticleThumbnail(post, resources.filesById);
  const title = preview.title || preview.description || ui('posts.readTheStory_1843e');
  const author =
    post.author?.displayName?.trim() ||
    (post.author?.handle ? `@${post.author.handle}` : ui('posts.user_5c50d'));

  return (
    <Link
      to={getLocalizedPostPath(post, language, {
        paywallsByKey: {
          ...resources.lockedPaywallsByPostId[post.id],
          ...resources.paywallsByPostId[post.id],
        },
      })}
      className="group flex min-w-0 items-center gap-3 rounded-lg py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring compact-sidebar:py-1"
    >
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'line-clamp-2 text-sm leading-5 font-medium wrap-anywhere transition-colors group-hover:text-brand-text',
            {
              'font-normal text-foreground/80': !preview.title,
            },
          )}
        >
          {title}
        </p>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-xs leading-4 text-muted-foreground">
          {showMetadataAuthor && (
            <span className="truncate">{metadataLabel ?? author}</span>
          )}
          {post.publishedAt && (
            <>
              {showMetadataAuthor && (
                <span aria-hidden="true" className="shrink-0">
                  ·
                </span>
              )}
              <time
                dateTime={post.publishedAt}
                suppressHydrationWarning
                className="shrink-0 whitespace-nowrap"
              >
                {getTimeAgo(post.publishedAt, language)}
              </time>
            </>
          )}
        </p>
      </div>
      {thumbnail && (
        <LazyImage
          src={thumbnail.url}
          alt=""
          width={56}
          height={48}
          className="h-12 w-14 shrink-0 rounded-md bg-muted"
          imageClassName="object-cover"
          placeholder={
            thumbnail.blurhash ? (
              <Blurhash hash={thumbnail.blurhash} width="100%" height="100%" />
            ) : undefined
          }
          errorFallback={<div className="h-full w-full bg-muted" />}
          refreshUrl={refreshFiles}
        />
      )}
    </Link>
  );
}
