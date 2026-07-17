import { useEffect, useState } from 'react';

import type { SafeComment, SafePost, SafeReplyComment } from '~/common/types/data.types';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import CommentFlagDialog from '../post-modals/comment-flag-dialog';
import CommentRemoveAlert from '../post-modals/comment-remove-alert';
import { commentsList } from './apis/comments-api';
import CommentItem from './components/comment-item';
import CommentSkeleton from './components/comment-skeleton';
import { useCommentsStore } from './stores/use-comments-store';

const COMMENTS_PAGE_SIZE = 40;

interface Props {
  post: SafePost;
  onEdit?: (comment: SafeComment) => void;
  onReply?: (comment: SafeComment) => void;
  noInitialize?: boolean;
  showNoComments?: boolean;
  userPostsType?: 'link' | 'sheet' | 'none';
  size?: 'sm' | 'md';
  className?: string;
}

export default function PostComments({
  post,
  onEdit,
  onReply,
  noInitialize = false,
  showNoComments = true,
  userPostsType = 'link',
  size = 'sm',
  className,
}: Props) {
  const { t, user } = useRootLoaderData();

  // * 댓글 목록
  const { comments, setComments, addComments, setPostId } = useCommentsStore();
  const [isLoading, setIsLoading] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);

  // * 초기화
  useEffect(() => {
    if (noInitialize) {
      setPostId(null);
      return;
    }
    setPostId(post.id);
    if (post && post.commentCount > 0) {
      setComments(null);
      setCursor(null);
      setIsLoading(true);
      commentsList({ postId: post.id, orderBy: 'asc', limit: COMMENTS_PAGE_SIZE, cursor })
        .then(({ ok, data }) => {
          if (ok === false) {
            return console.error(data.error?.message || 'Comments list fetch failed');
          }
          if (!data.items) return;
          setComments(data.items);
          setCursor(data.cursor || null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setComments([]);
      setCursor(null);
    }
    return () => {
      setPostId(null);
    };
    // 같은 상세 페이지 내에서 post 객체가 갱신돼도(리액션/카운트 등)
    // 댓글 목록 초기화를 다시 하지 않도록 post.id 기준으로만 초기화한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, noInitialize]);

  // * 댓글 무한 스크롤
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const { observerTarget } = useObserver(
    comments ?? [],
    () => {
      if (isLoadingMore || cursor === null) return;
      setIsLoadingMore(true);
      commentsList({
        postId: post?.id,
        orderBy: 'asc',
        limit: COMMENTS_PAGE_SIZE,
        cursor,
      })
        .then(({ ok, data }) => {
          if (ok === false) {
            return console.error(data.error?.message || 'Comments list fetch failed');
          }
          if (!data.items) return;
          addComments(data.items);
          setCursor(data.cursor || null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoadingMore(false);
        });
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  const sideBarStore = useSideBarStore();

  // * 댓글 삭제 알림
  const [removeComment, setRemoveComment] = useState<
    SafeComment | SafeReplyComment | null
  >(null);
  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
  const handleOpenRemoveAlert = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.setLoginOpen(true);
    setRemoveComment(comment);
    setIsRemoveAlertOpen(true);
  };

  // * 댓글 신고 다이얼로그
  const [flagComment, setFlagComment] = useState<SafeComment | SafeReplyComment | null>(
    null,
  );
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false);
  const handleOpenFlagDialog = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.setLoginOpen(true);
    setFlagComment(comment);
    setIsFlagDialogOpen(true);
  };

  return (
    <>
      {/* 기존 댓글 */}
      {(post.commentCount > 0 || comments?.length > 0) && (
        <SmoothFadeIn
          replayKey={comments === null ? 0 : 1}
          offsetX={0}
          opacityDuration={0.09}
          filterDuration={0.1}
          moveDuration={0.1}
          className="w-full"
        >
          <div
            className={cn(
              'flex flex-col gap-4.5 rounded-2xl bg-accent/40 px-4 py-5 dark:bg-accent/40',
              { 'gap-5': size === 'md' },
              className,
            )}
          >
            {comments === null &&
              Array.from({ length: Math.min(post.commentCount - 1, 9) }).map((_, i) => (
                <CommentSkeleton key={i} />
              ))}
            {comments?.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                post={post}
                onEdit={onEdit}
                onRemove={handleOpenRemoveAlert}
                onFlag={handleOpenFlagDialog}
                onReply={onReply}
                onReplyFlag={handleOpenFlagDialog}
                userPostsType={userPostsType}
                size={size}
              />
            ))}
            {isLoading && <CommentSkeleton />}
          </div>
        </SmoothFadeIn>
      )}
      {showNoComments && post.commentCount === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground d:pt-5 d:pb-12">
          {t.words.noComments}
        </p>
      )}
      {post.commentCount > 0 && observerTarget && (
        <div ref={observerTarget} className="relative bottom-20 h-10 w-px" />
      )}

      {/* 삭제/신고 알림 */}
      {post && removeComment && (
        <CommentRemoveAlert
          open={isRemoveAlertOpen}
          onOpenChange={setIsRemoveAlertOpen}
          comment={removeComment}
        />
      )}
      {post && flagComment && (
        <CommentFlagDialog
          open={isFlagDialogOpen}
          onOpenChange={setIsFlagDialogOpen}
          comment={flagComment}
        />
      )}
    </>
  );
}
