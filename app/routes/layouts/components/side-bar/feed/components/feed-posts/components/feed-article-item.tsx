/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { Blurhash } from 'react-blurhash';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import EyeCheckIcon from '~/components/svg/eye-check.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import LazyImage from '~/components/ui/lazy-image';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import type { RenderFile } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import type { PinScope } from './post-actions/apis/post-pin-api';
import PostActions from './post-actions/post-actions';
import PostChannel from './post-actions/post-channel';
import PostMore from './post-actions/post-more';

interface Props {
  post: SafePost;
  onClick: (post: SafePost) => void;
  onCommentClick: (post: SafePost) => void;
  showChannel?: boolean;
  canPin?: boolean;
  pinScope?: PinScope;
  onPinChange?: () => void;
  className?: string;
}

export default function FeedArticleItem({
  post,
  onClick,
  onCommentClick,
  showChannel = false,
  canPin = false,
  pinScope = 'user',
  onPinChange,
  className,
}: Props) {
  const [language] = useLanguage();
  const { openUserPostsSheet } = useSideBarStore();
  const title = post.i18n?.title?.[language] ?? post.title;
  const previewText = post.i18n?.previewText?.[language] ?? post.previewText;

  const thumbnail = post.thumbnailFile;

  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      role="button"
      aria-label="View post details"
      onClick={() => onClick(post)}
      className={cn(
        'flex h-full w-full cursor-pointer flex-col items-start bg-background shadow-xs t:rounded-xl @4xl:mx-auto @4xl:w-[800px] dark:shadow-none',
        'gap-3.5 pb-4 @sm:gap-4 @sm:pb-5 @lg:gap-4.5 @2xl:pb-6 @3xl:gap-5 @3xl:pb-8 @4xl:pb-10',
        className,
      )}
    >
      {thumbnail && <FeedArticleThumbnail thumbnail={thumbnail as any} />}

      <div className="flex w-full items-center justify-between gap-3 px-3.5 @sm:px-4.5 @2xl:px-5 @3xl:px-7 @4xl:px-10">
        <div className="z-1">
          {title && (
            <h2 className="line-clamp-2 text-[17px] font-semibold tracking-tight text-foreground @sm:text-[18px] @md:text-[19px]">
              {title}
            </h2>
          )}
          <p
            className={cn('mt-1 line-clamp-2 text-[15px] text-foreground/70', {
              'line-clamp-4': !title,
            })}
          >
            {previewText.startsWith(title ?? '')
              ? previewText.replace(title ?? '', '')
              : previewText}
          </p>
        </div>
      </div>

      <div
        className={cn(
          'mt-0.5 flex w-full items-start justify-between gap-4 px-3.5 @sm:px-4.5 @2xl:px-5 @3xl:px-7 @4xl:px-10',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                <DefaultProfileAvatar handle={post.author.handle} />
              )
            }
            className="size-10 rounded-xl t:size-9"
            onClick={(e) => {
              e.stopPropagation();
              openUserPostsSheet(post.author.handle);
            }}
          />
          <div className="flex shrink flex-col gap-1 overflow-hidden">
            <div className="flex items-baseline gap-1.5">
              <DisplayNameWithIcon
                displayName={post.author.displayName}
                kind={post.author.kind}
                containerClassName="shrink-0"
                className="text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                iconClassName="size-2.5"
                onClick={(e) => {
                  e.stopPropagation();
                  openUserPostsSheet(post.author.handle);
                }}
              />
              {post.author.handle && (
                <p
                  className={cn(
                    'shrink truncate text-sm tracking-tight text-muted-foreground t:text-xs @md:tracking-normal',
                    {
                      'hidden @md:block':
                        post.author.displayName.length + post.author.handle.length > 20,
                    },
                  )}
                >
                  @{post.author.handle}
                </p>
              )}
            </div>
            <time
              className={cn(
                'text-muted-foreground',
                'text-[13px] leading-3 text-muted-foreground t:text-[12px]',
              )}
            >
              {getTimeAgo(post.publishedAt, language)}
            </time>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {showChannel && post.channel && post.channel.visibility === 'PRIVATE' && (
            <EyeCheckIcon className="mr-0.5 size-3.5 text-muted-foreground @md:mr-0.75" />
          )}
          {showChannel && post.channel && post.channel.status !== 'DELETED' && (
            <PostChannel post={post} className="shrink-0" />
          )}
          <PostMore
            post={post}
            className="shrink-0"
            canPin={canPin}
            pinScope={pinScope}
            onPinChange={onPinChange}
          />
        </div>
      </div>
      <div className="-mt-1.5 w-full px-3.5 @sm:px-4.5 @2xl:px-5 @3xl:px-7 @4xl:px-10">
        <PostActions
          post={post}
          onCommentClick={onCommentClick}
          size="sm"
          className={cn('mt-1', { 'mt-0': post.type === 'ARTICLE' })}
        />
      </div>
    </article>
  );
}

function FeedArticleThumbnail({ thumbnail }: { thumbnail: RenderFile }) {
  const image = thumbnail.renderCache?.preview || thumbnail.renderCache?.original;
  const hasRatioMeta =
    typeof image.width === 'number' &&
    typeof image.height === 'number' &&
    image.width > 0 &&
    image.height > 0;
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    aspectRatio: hasRatioMeta ? `${image.width}/${image.height}` : '16/9',
  };

  return (
    <div
      className="max-h-[260px] w-full overflow-hidden rounded-none t:rounded-t-xl"
      style={wrapperStyle}
    >
      <LazyImage
        src={image.url}
        fallback={
          thumbnail.renderCache?.original.blurhash ? (
            <Blurhash
              hash={thumbnail.renderCache?.original.blurhash}
              width="100%"
              height="100%"
              punch={1}
            />
          ) : null
        }
        className="aspect-auto h-full w-full"
      />
    </div>
  );
}
