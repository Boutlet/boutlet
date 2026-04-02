import { useState } from 'react';
import { CgProfile } from 'react-icons/cg';

import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import { useFeedStore } from '~/stores/use-feed-store';

import PostActions from '../post-actions/post-actions';
import PostMore from '../post-actions/post-more';

interface Props {
  className?: string;
}

export default function PostDetailsContent({ className }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { post, filesById, codeHtmlsById, paywallsByKey, lockedPaywallsByKey } =
    useFeedStore();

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
    <article className={cn('w-full', className)}>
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
                <CgProfile className="text-muted-foreground/90" />
              )
            }
            className="size-10 rounded-xl t:size-9"
          />
          <div className="flex shrink flex-col gap-1">
            <div className="flex items-baseline gap-1.5">
              <h4 className="shrink-0 text-[15px] font-semibold tracking-tight t:text-sm @md:tracking-normal">
                {post.author.displayName}
              </h4>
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
        <PostMore post={post} />
      </div>

      <div
        className={cn(
          'flex w-full shrink grow flex-col justify-center overflow-hidden',
          'mt-4 h-auto gap-2 @sm:mt-5 @md:mt-6',
        )}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
          <PostDocumentRenderer
            key={post.id}
            document={post.document.structure}
            filesById={filesById}
            codeHtmlsById={codeHtmlsById}
            paywallsByKey={paywallsByKey}
            lockedPaywallsByKey={lockedPaywallsByKey}
            imageMaxHeight={600}
            onImageFullscreen={handleImageClick}
            onRefreshFile={refreshFile}
          />
        </div>
      </div>

      <div className="mt-8 text-sm text-muted-foreground @sm:mt-8.5 @md:mt-9">
        <time>{new Date(post.lastEditedAt || post.publishedAt).toLocaleString()}</time>
        {post.lastEditedAt && <span className="ml-2">({t.words.edited})</span>}
      </div>

      <div className="mt-4 w-full border-t border-b py-4">
        <PostActions post={post} onCommentClick={() => null} size="md" />
      </div>

      {/* <PostComments
        post={post}
        onEdit={handleEditTo}
        onReply={handleReplyTo}
        size="md"
        className="bg-transparent px-0 dark:bg-transparent"
      /> */}

      {/* 코멘트 */}
      {/* {isDesktop ? (
        <PostCommentsDialog
          open={commentDialogOpen}
          onOpenChange={setCommentDialogOpen}
          post={selectedPost}
          filesById={filesById}
          codeHtmlsById={codeHtmlsById}
          paywallsByKey={paywallsByKey}
          lockedPaywallsByKey={lockedPaywallsByKey}
          onImageClick={handleImageClick}
          onRefreshFile={refreshFile}
          noInitialize
          initialEditTo={editTo}
          initialReplyTo={replyTo}
        />
      ) : (
        <PostCommentsDrawer
          open={commentDialogOpen}
          onOpenChange={setCommentDialogOpen}
          post={selectedPost}
          noInitialize
          showComments={false}
          initialEditTo={editTo}
          initialReplyTo={replyTo}
        />
      )} */}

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
