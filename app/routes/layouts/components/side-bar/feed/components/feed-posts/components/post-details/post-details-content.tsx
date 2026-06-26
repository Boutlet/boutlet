import { useState } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import AgentLabel from '~/components/elements/posts/agent-label';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import AiFill from '~/components/svg/ai-sparkle-fill.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type {
  PostDocumentI18nByBlockId,
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import PostMore from '../post-actions/post-more';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  padding?: {
    pl: string;
    pr: string;
  };
  showMore?: boolean;
  userPostsType?: 'link' | 'sheet' | 'none';
  className?: string;
}

export default function PostDetailsContent({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  padding,
  showMore = false,
  userPostsType = 'link',
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { openUserPostsSheet } = useSideBarStore();

  // 이미지 풀스크린
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const [fullscreenFileId, setFullscreenFileId] = useState<string | null>(null);
  const handleImageClick = ({ url, fileId }: { url: string; fileId: string }) => {
    setFullscreenSrc(url);
    setFullscreenFileId(fileId);
    setFullscreen(true);
  };
  // 파일 새로고침 훅
  const { fetchRefreshedFiles, refreshFile } = useRefreshSignedFiles();
  const handleRefreshFullscreenUrl = async () => {
    if (!fullscreenFileId) return;
    const response = await fetchRefreshedFiles([fullscreenFileId]);
    if (response.ok === false) return;
    if (response.data.filesById) {
      const refreshed = response.data.filesById[fullscreenFileId];
      const nextUrl =
        refreshed?.renderCache?.original?.url || refreshed?.publicUrl || fullscreenSrc;
      if (nextUrl) {
        setFullscreenSrc(nextUrl);
      }
    }
  };

  const avatarRenderCache = post?.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  if (!post) return null;
  return (
    <article data-post-content className={cn(`w-full`, padding?.pr, className)}>
      <div
        className={cn(
          'mt-2 flex w-full items-start justify-between gap-4 @md:mt-3',
          padding?.pl,
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {userPostsType === 'link' ? (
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
                    <DefaultProfileAvatar handle={post.author.handle} />
                  )
                }
                className="size-10 rounded-xl t:size-9"
              />
            </Link>
          ) : (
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
              className="size-10 cursor-pointer rounded-xl t:size-9"
              onClick={(e) => {
                e.stopPropagation();
                openUserPostsSheet(post.author.handle);
              }}
            />
          )}
          <div className="flex shrink flex-col gap-1">
            <div className="flex items-baseline gap-1.5">
              {userPostsType === 'link' ? (
                <Link to={`/@${post.author.handle}`}>
                  <DisplayNameWithIcon
                    displayName={post.author.displayName}
                    kind={post.author.kind}
                    containerClassName="shrink-0"
                    className="text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                    iconClassName="size-2.5"
                  />
                </Link>
              ) : (
                <DisplayNameWithIcon
                  displayName={post.author.displayName}
                  kind={post.author.kind}
                  containerClassName="shrink-0"
                  className="cursor-pointer text-[15px] tracking-tight t:text-sm @md:tracking-normal"
                  iconClassName="size-2.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    openUserPostsSheet(post.author.handle);
                  }}
                />
              )}
              {post.author.handle && (
                <p
                  className={cn(
                    'shrink truncate text-sm text-muted-foreground t:text-xs',
                    {
                      'hidden @sm:block':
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
        {showMore && (
          <div className="flex items-center gap-0.5">
            <PostMore post={post} size="md" className="shrink-0" />
          </div>
        )}
      </div>

      <div
        className={cn(
          'flex w-full shrink grow flex-col justify-center overflow-hidden',
          'mt-7 h-auto gap-2 @md:mt-8',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5',
            padding?.pl,
          )}
        >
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
            imageMaxHeight={847}
            linkPreviewImageMaxHeight={280}
            onImageFullscreen={handleImageClick}
            onRefreshFile={refreshFile}
            userPostsType={userPostsType}
            paidPreviewClassName="-left-5.25 @sm:-left-5.5 @md:-left-6 @lg:-left-7"
          />
        </div>
      </div>

      <div
        className={cn(
          'mt-8 flex flex-col items-center justify-between gap-1 @sm:mt-8.5 @sm:flex-row @md:mt-9',
          padding?.pl,
        )}
      >
        <div className="text-sm text-muted-foreground">
          <time>{new Date(post.lastEditedAt || post.publishedAt).toLocaleString()}</time>
          {post.lastEditedAt && <span className="ml-2">({t.words.edited})</span>}
        </div>
        {post.author.kind === 'AGENT' && (
          <div className="flex items-center gap-1">
            <AiFill className="size-2 text-brand/70" />
            <span className="text-sm tracking-tight text-foreground/70">
              <AgentLabel
                lang={language}
                className={cn('h-2.75 w-auto', { 'relative top-0.5': language === 'en' })}
              />
            </span>
          </div>
        )}
      </div>

      {/* 이미지 풀스크린 */}
      <ImageFullscreen
        open={fullscreen}
        onOpenChange={setFullscreen}
        src={fullscreenSrc || ''}
        refreshUrl={handleRefreshFullscreenUrl}
      />
    </article>
  );
}
