/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { CgProfile } from 'react-icons/cg';

import type { SafePostWithDocument } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';

import { PostDocumentRenderer } from '../../../../post/renderer/post-document-renderer';
import type { RenderFilesById } from '../../../../post/renderer/types/post-renderer.types';

interface Props {
  post: SafePostWithDocument;
  filesById: RenderFilesById;
  onClick: (post: SafePostWithDocument) => void;
  // onCommentClick: (post: SafePostWithDocument, refreshPost?: () => void) => void;
  onImageClick: (url: string) => void;
  className?: string;
}

export default function FeedPostItem({
  post,
  filesById,
  onClick,
  // onCommentClick,
  onImageClick,
  className,
}: Props) {
  const [language] = useLanguage();

  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      role="button"
      aria-label="View post details"
      onClick={() => onClick(post)}
      className={cn(
        'flex h-full w-full flex-col items-start bg-background shadow-xs t:rounded-xl dark:shadow-none',
        'gap-3.5 px-3 py-4 @sm:gap-4 @sm:px-4 @sm:py-5 @lg:gap-4.5 @2xl:px-5 @2xl:py-6 @3xl:gap-5 @3xl:px-7 @3xl:py-8',
        className,
      )}
    >
      <div className={cn('flex w-full items-start justify-between gap-4')}>
        <div className="flex items-center gap-2.5">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                <CgProfile className="text-muted-foreground/90" />
              )
            }
            className="size-10 rounded-xl t:size-9"
          />
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-1.5">
              <h4 className="text-[15px] font-semibold t:text-sm">
                {post.author.displayName}
              </h4>
              {post.author.handle && (
                <p className="text-sm text-muted-foreground t:text-xs">
                  @{post.author.handle}
                </p>
              )}
            </div>
            <p
              className={cn(
                'text-muted-foreground',
                'text-[13px] leading-3 text-muted-foreground t:text-[12px] @xl:text-[13px] @xl:leading-3.25 @2xl:text-[14px] @2xl:leading-3.5',
              )}
            >
              {getTimeAgo(post.publishedAt, language)}
            </p>
          </div>
        </div>
        {/* 추가 메뉴 */}
        {/* <FeedMore social={social} /> */}
      </div>
      <div
        className={cn(
          'flex w-full shrink grow flex-col justify-center overflow-hidden',
          'h-auto gap-2',
        )}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
          <PostDocumentRenderer
            key={post.id}
            document={post.document.structure}
            filesById={filesById}
            imageMaxHeight={420}
            onImageFullscreen={onImageClick}
            clampEnabled
            clampTextLines={5}
            clampBlockLineWeights={{
              image: 3,
              paywall: 3,
              video: 4,
              embed: 3,
            }}
            clampTableMaxHeight={200}
          />
        </div>
      </div>
      {/* <FeedActions
        social={social}
        onCommentClick={onCommentClick}
        refreshSocial={refreshSocial}
        className={cn('mt-3', prClassName)}
      /> */}
    </article>
  );
}
