import type { ReactNode } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';
import { userProfilePath } from '~/lib/users/user-profile.types';

export function PostItemHeader({
  post,
  language,
  actions,
}: {
  post: Pick<SafePost, 'author' | 'channel' | 'publishedAt' | 'boutContext'>;
  language: string;
  actions?: ReactNode;
}) {
  const ui = useUiTranslation();
  const author = post.author;
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  return (
    <div
      data-slot="post-item-header"
      data-author-presentation={showAuthor ? 'PROFILE' : 'NONE'}
      className="flex items-center gap-3"
    >
      {showAuthor && <PostItemAuthorAvatar author={author} />}
      <div className="min-w-0 flex-1 text-sm">
        {showAuthor && (
          <p className="truncate font-medium">
            {author?.handle ? (
              <Link
                to={userProfilePath(author.handle)}
                className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-focus"
              >
                {author.displayName || ui('posts.user_5c50d')}
              </Link>
            ) : (
              (author?.displayName ?? ui('posts.user_5c50d'))
            )}
            <span className="ml-2 font-normal text-muted-foreground">
              {author?.handle ? `@${author.handle}` : ''}
            </span>
          </p>
        )}
        {(post.channel || post.publishedAt) && (
          <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            {post.channel && (
              <PostChannelLink channel={post.channel} language={language} />
            )}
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
      {actions}
    </div>
  );
}

/** Channel attribution shares author-link hover/focus behavior in cards and details. */
export function PostChannelLink({
  channel,
  language,
}: {
  channel: NonNullable<SafePost['channel']>;
  language: string;
}) {
  const name = getLocalizedChannelName(channel, language);
  if (!channel.slug?.trim()) return <span className="truncate">{name}</span>;
  return (
    <Link
      to={`/channels/${encodeURIComponent(channel.slug)}`}
      className="truncate rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-focus"
    >
      {name}
    </Link>
  );
}

/** Shared avatar derivatives and fallback for Post attribution. */
export function PostItemAuthorAvatar({ author }: { author: SafePost['author'] }) {
  const avatarRenderCache = author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | null
    | undefined;
  return (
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
  );
}
