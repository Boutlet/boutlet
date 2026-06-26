/* eslint-disable jsx-a11y/no-noninteractive-element-to-interactive-role */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from 'react';
import { useRevalidator } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import Pin from '~/components/svg/pin.svg?react';
import Unpin from '~/components/svg/unpin.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn, debounce } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type {
  PostDocumentI18nByBlockId,
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import {
  type PinScope,
  unpinPostApi,
} from '../side-bar/feed/components/feed-posts/components/post-actions/apis/post-pin-api';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  onClick?: (post: SafePost) => void;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile: (fileId: string) => Promise<void> | void;
  canUnpin?: boolean;
  pinScope?: PinScope;
  onPinChange?: () => void;
  className?: string;
}

export default function PinnedPostItem({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  onClick,
  onImageClick,
  onRefreshFile,
  canUnpin = false,
  pinScope = 'user',
  onPinChange,
  className,
}: Props) {
  const avatarRenderCache = post.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      role="button"
      aria-label="View post details"
      onClick={() => onClick?.(post)}
      className={cn(
        'flex h-full max-h-[140px] min-h-[127px] w-[320px] cursor-pointer flex-col items-start rounded-xl bg-background shadow-xs dark:bg-accent/20 dark:shadow-none',
        'gap-2 p-4',
        className,
      )}
    >
      <div className={cn('flex w-full items-start justify-between gap-4')}>
        <div className="flex min-w-0 items-center gap-2.25">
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
            className="size-6 rounded-md"
          />
          <div className="flex shrink flex-col gap-1 overflow-hidden">
            <div className="flex items-baseline gap-1.5">
              <DisplayNameWithIcon
                displayName={post.author.displayName}
                kind={post.author.kind}
                containerClassName="shrink-0"
                className="text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                iconClassName="size-2.5"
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
          </div>
        </div>
        {/* 추가 메뉴 */}
        <div className="flex items-center gap-0.5">
          <UnpinMenu
            post={post}
            pinScope={pinScope}
            disabled={!canUnpin}
            onPinChange={onPinChange}
          />
        </div>
      </div>
      <div
        className={cn('flex w-full shrink grow flex-col overflow-hidden', 'h-auto gap-2')}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left">
          <PostDocumentRenderer
            key={post.id}
            className="text-sm!"
            document={post.document.structure}
            i18nByBlockId={
              post.document.i18nByBlockId as PostDocumentI18nByBlockId | null
            }
            postLang={post.lang}
            filesById={filesById}
            codeHtmlsById={codeHtmlsById}
            paywallsByKey={paywallsByKey}
            lockedPaywallsByKey={lockedPaywallsByKey}
            imageMaxHeight={160}
            onImageFullscreen={onImageClick}
            onRefreshFile={onRefreshFile}
            showExpand={false}
            clampEnabled
            clampLoadingPulse
            clampTextLines={3}
            clampBlockLineWeights={{
              image: 3,
              paywall: 3,
              video: 3,
              embed: 3,
            }}
            clampTableMaxHeight={110}
            clampCodeMaxHeight={110}
            paidPreviewClassName="hidden"
            headingSize="feed"
          />
        </div>
      </div>
    </article>
  );
}

interface UnpinMenuProps {
  post: SafePost;
  pinScope: PinScope;
  disabled?: boolean;
  onPinChange?: () => void;
}

function UnpinMenu({ post, pinScope, disabled = false, onPinChange }: UnpinMenuProps) {
  const { t, user } = useRootLoaderData();
  const toast = useToast();
  const { revalidate } = useRevalidator();
  const [isUnpinning, setIsUnpinning] = useState(false);
  const handleUnpinPost = debounce(() => {
    if (!user || isUnpinning || disabled) return;
    setIsUnpinning(true);
    unpinPostApi(post.id, pinScope)
      .then(({ ok, data }) => {
        if (ok === false) {
          console.error(data.error?.message || 'Failed to unpin post');
          return;
        }
        toast.add({
          title: t.sideBar.feed.post.unpinnedPost,
          type: 'success',
        });
        onPinChange?.();
        revalidate();
      })
      .catch((error) => console.error(error))
      .finally(() => setIsUnpinning(false));
  }, 200);

  return (
    <DropdownMenu disabled={disabled}>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            {...props}
            size="icon-xs"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
          >
            <Pin className="size-3.25 text-foreground/80" />
          </Button>
        )}
      />
      <DropdownMenuContent side="top">
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            handleUnpinPost();
          }}
        >
          <Unpin />
          {t.sideBar.feed.post.unpinPost}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
