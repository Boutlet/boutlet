import { useState } from 'react';
import { CgProfile } from 'react-icons/cg';

import type { SafeComment, SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import { useFeedStore } from '~/stores/use-feed-store';

import PostActions from '../post-actions/post-actions';
import PostMore from '../post-actions/post-more';
import PostComments from '../post-comments/post-comments';
import PostCommentsDialog from '../post-comments/post-comments-dialog';
import PostCommentsDrawer from '../post-comments/post-comments-drawer';

interface Props {
  className?: string;
}

export default function PostDetails({ className }: Props) {
  const [language] = useLanguage();

  const { post, filesById } = useFeedStore();

  // 이미지 풀스크린
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const handleImageClick = (url: string) => {
    setFullscreenSrc(url);
    setFullscreen(true);
  };

  // * 코멘트 다이얼로그
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<SafePost | null>(null);
  const [editTo, setEditTo] = useState<SafeComment | null>(null); // 수정 대상 댓글
  const [replyTo, setReplyTo] = useState<SafeComment | null>(null); // 답글 대상 댓글 (대댓글 작성 시)

  // 코멘트 다이얼로그 열기 핸들러
  const handleCommentOpen = (p: SafePost) => {
    setReplyTo(null);
    setEditTo(null);
    setSelectedPost(p);
    setCommentDialogOpen(true);
  };

  // 답글 수정 핸들러
  const handleEditTo = (comment: SafeComment) => {
    setReplyTo(null);
    setEditTo(comment);
    setSelectedPost(post);
    setCommentDialogOpen(true);
  };

  // 답글 작성 핸들러
  const handleReplyTo = (comment: SafeComment) => {
    setEditTo(null);
    setReplyTo(comment);
    setSelectedPost(post);
    setCommentDialogOpen(true);
  };

  const avatarRenderCache = post?.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  const isDesktop = useDesktopQuery();

  if (!post) return null;
  return (
    <article
      className={cn(
        'flex h-full w-full flex-col items-start',
        'gap-4 px-4 py-4 @sm:gap-5 @sm:px-5 @md:px-6 @lg:gap-6 @lg:px-7 @xl:px-8 @2xl:px-9 @3xl:gap-7 @3xl:px-10',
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
                'text-[13px] leading-3 text-muted-foreground t:text-[12px]',
              )}
            >
              {getTimeAgo(post.publishedAt, language)}
            </p>
          </div>
        </div>
        {/* 추가 메뉴 */}
        <PostMore post={post} />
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
            imageMaxHeight={600}
            onImageFullscreen={handleImageClick}
          />
        </div>
      </div>

      <div className="mt-6 w-full border-t border-b py-4">
        <PostActions post={post} onCommentClick={handleCommentOpen} size="md" />
      </div>

      <PostComments
        post={post}
        onEdit={handleEditTo}
        onReply={handleReplyTo}
        size="md"
        className="bg-transparent px-0 dark:bg-transparent"
      />

      {/* 코멘트 */}
      {isDesktop ? (
        <PostCommentsDialog
          open={commentDialogOpen}
          onOpenChange={setCommentDialogOpen}
          post={selectedPost}
          onImageClick={handleImageClick}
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
      )}

      {/* 이미지 풀스크린 */}
      <ImageFullscreen
        open={fullscreen}
        onOpenChange={setFullscreen}
        src={fullscreenSrc || ''}
      />
    </article>
  );
}
