/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import EyeCheckIcon from '~/components/svg/eye-check.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { PostArticle } from '~/routes/layouts/components/feed/post-article';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type {
  PostDocumentI18nByBlockId,
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import type { PinScope } from './post-actions/apis/post-pin-api';
import PostActions from './post-actions/post-actions';
import PostChannel from './post-actions/post-channel';
import PostMore from './post-actions/post-more';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  onClick: (post: SafePost) => void;
  onCommentClick: (post: SafePost) => void;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  showChannel?: boolean;
  canPin?: boolean;
  pinScope?: PinScope;
  onPinChange?: () => void;
  className?: string;
}

export default function FeedPostItem({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  onClick,
  onCommentClick,
  onImageClick,
  onRefreshFile,
  showChannel = false,
  canPin = false,
  pinScope = 'user',
  onPinChange,
  className,
}: Props) {
  const [language] = useLanguage();
  const { openUserPostsSheet } = useSideBarStore();

  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      role="button"
      aria-label="View post details"
      onClick={() => onClick(post)}
      className={cn(
        'flex h-full w-full cursor-pointer flex-col items-start bg-background shadow-xs t:rounded-xl @4xl:w-[800px] dark:shadow-none',
        'gap-3.5 px-3.5 py-4 @sm:gap-4 @sm:px-4.5 @sm:py-5 @lg:gap-4.5 @2xl:px-5 @2xl:py-6 @3xl:gap-5 @3xl:px-7 @3xl:py-8 @4xl:mx-auto @4xl:px-10 @4xl:py-10',
        className,
      )}
    >
      <div className={cn('flex w-full items-start justify-between gap-4')}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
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
        {/* 추가 메뉴 */}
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
              onImageFullscreen={onImageClick}
              onRefreshFile={onRefreshFile}
              clampEnabled
              clampTextLines={5}
              clampBlockLineWeights={{
                image: 3,
                paywall: 3,
                video: 3,
                embed: 3,
              }}
              clampTableMaxHeight={200}
              clampCodeMaxHeight={240}
              userPostsType="none"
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
