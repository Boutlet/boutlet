/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { Link } from 'react-router';

import type { ChannelPreview, SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import EyeCheckIcon from '~/components/svg/eye-check.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type {
  PostDocumentI18nByBlockId,
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import type { PinScope } from '../side-bar/feed/components/feed-posts/components/post-actions/apis/post-pin-api';
import PostActions from '../side-bar/feed/components/feed-posts/components/post-actions/post-actions';
import PostMore from '../side-bar/feed/components/feed-posts/components/post-actions/post-more';
import { PostArticle } from './post-article';
import PostChannel from './post-channel';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  onChannelClick?: (channel: ChannelPreview) => void;
  onClick?: (post: SafePost) => void;
  onCommentClick: (post: SafePost) => void;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  showChannel?: boolean;
  canPin?: boolean;
  pinScope?: PinScope;
  className?: string;
}

export default function PostItem({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  onClick,
  onChannelClick,
  onCommentClick,
  onImageClick,
  onRefreshFile,
  showChannel = false,
  canPin = false,
  pinScope = 'user',
  className,
}: Props) {
  const [language] = useLanguage();

  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      data-post-id={post.id}
      role="button"
      aria-label="View post details"
      onClick={() => onClick?.(post)}
      className={cn(
        'flex h-fit w-full cursor-pointer flex-col items-start rounded-xl bg-background shadow-xs dark:bg-accent/20 dark:shadow-none',
        'gap-3.5 px-4 py-4.5 @md:px-5 @md:py-5.5 @lg:gap-4 @lg:px-5.5 @lg:py-6 @3xl:gap-5',
        className,
      )}
    >
      <div className={cn('flex w-full items-start justify-between gap-4')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Link to={`/@${post.author.handle}`}>
            <Avatar
              src={
                avatarRenderCache?.derivatives?.md?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : (
                  <DefaultProfileAvatar
                    handle={post.author.handle}
                    className="text-muted-foreground/90"
                  />
                )
              }
              className="size-10 rounded-xl t:size-9"
            />
          </Link>
          <div className="flex shrink flex-col gap-1 overflow-hidden">
            <div className="flex items-baseline gap-1.5">
              <Link to={`/@${post.author.handle}`}>
                <DisplayNameWithIcon
                  displayName={post.author.displayName}
                  kind={post.author.kind}
                  containerClassName="shrink-0"
                  className="text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                  iconClassName="size-2.5"
                />
              </Link>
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
        {/* 추가 메뉴 */}
        <div className="flex items-center gap-0.5">
          {showChannel && post.channel && post.channel.visibility === 'PRIVATE' && (
            <EyeCheckIcon className="mr-0.75 size-3.5 text-muted-foreground" />
          )}
          {showChannel && post.channel && post.channel.status !== 'DELETED' && (
            <Link to={`/channels/${post.channel.slug}`}>
              <PostChannel post={post} className="shrink-0" onClick={onChannelClick} />
            </Link>
          )}
          <PostMore
            post={post}
            className="shrink-0"
            canPin={canPin}
            pinScope={pinScope}
          />
        </div>
      </div>
      <div
        className={cn(
          'flex w-full shrink grow flex-col justify-center overflow-hidden',
          'h-auto gap-2',
        )}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
          {post.type === 'ARTICLE' ? (
            <PostArticle post={post} />
          ) : (
            <PostDocumentRenderer
              key={post.id}
              document={post.document.structure}
              i18nByBlockId={
                post.document.i18nByBlockId as PostDocumentI18nByBlockId | null
              }
              postLang={post.lang}
              filesById={filesById}
              codeHtmlsById={codeHtmlsById}
              paywallsByKey={paywallsByKey}
              lockedPaywallsByKey={lockedPaywallsByKey}
              imageMaxHeight={520}
              linkPreviewImageMaxHeight={200}
              onImageFullscreen={onImageClick}
              onRefreshFile={onRefreshFile}
              clampEnabled
              // clampLoadingPulse // clampLoadingPulse 사용시 스크롤 조정이 맞지 않음
              clampTextLines={5}
              clampBlockLineWeights={{
                image: 3,
                paywall: 3,
                video: 3,
                embed: 3,
              }}
              clampTableMaxHeight={200}
              clampCodeMaxHeight={240}
              paidPreviewClassName="hidden"
              headingSize="feed"
            />
          )}
        </div>
      </div>
      <PostActions
        post={post}
        onCommentClick={onCommentClick}
        size="sm"
        className="mt-1"
      />
    </article>
  );
}
