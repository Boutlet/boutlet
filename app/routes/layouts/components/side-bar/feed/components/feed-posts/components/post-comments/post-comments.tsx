import { useEffect, useState } from 'react';

import type { SafeComment, SafePost, SafeReplyComment } from '~/common/types/data.types';
import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import CommentFlagDialog from '../post-modals/comment-flag-dialog';
import CommentRemoveAlert from '../post-modals/comment-remove-alert';
import { commentsList } from './apis/comments-api';
import CommentItem from './components/comment-item';
import CommentSkeleton from './components/comment-skeleton';

const COMMENTS_PAGE_SIZE = 40;

interface Props {
  post: SafePost;
  refreshPost?: () => void;
  onReply?: (comment: SafeComment) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export default function PostComments({
  post,
  // refreshPost,
  onReply,
  size = 'sm',
  className,
}: Props) {
  const { t, user } = useRootLoaderData();

  // * 댓글 목록
  const [comments, setComments] = useState<SafeComment[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);

  // * 초기화
  useEffect(() => {
    if (post && post.commentCount > 0) {
      setComments(null);
      setCursor(null);
      setIsLoading(true);
      commentsList({ postId: post.id, orderBy: 'asc', limit: 40, cursor })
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post]);

  // * 댓글 무한 스크롤
  const { observerTarget } = useObserver(
    comments ?? [],
    () => {
      if (isLoading || cursor === null) return;
      setIsLoading(true);
      commentsList({
        postId: post?.id,
        orderBy: 'desc',
        limit: COMMENTS_PAGE_SIZE,
        cursor,
      })
        .then(({ ok, data }) => {
          if (ok === false) {
            return console.error(data.error?.message || 'Comments list fetch failed');
          }
          if (!data.items) return;
          setComments((prev) => (prev ? [...prev, ...data.items] : data.items));
          setCursor(data.cursor || null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoading(false);
        });
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 스트림 업데이트 반영
  // const streamStore = useStreamStore();
  // useEffect(() => {
  //   if (!social?.id) return;
  //   if (!streamStore.addedComments || !streamStore.addedComments[social?.id]) return;
  //   requestAnimationFrame(() => {
  //     const newComments = streamStore.addedComments[social.id].filter(
  //       (c) => c.author.id !== user?.id,
  //     );
  //     setComments((prev) => {
  //       if (prev) {
  //         const noDupMap = new Map<string, SafeComment>();
  //         prev.forEach((c) => noDupMap.set(c.id, c));
  //         newComments.forEach((c) => noDupMap.set(c.id, c as unknown as SafeComment));
  //         const noDupComments = Array.from(noDupMap.values());
  //         return noDupComments.sort(
  //           (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  //         );
  //       }
  //       return newComments as unknown as SafeComment[];
  //     });
  //   });
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [streamStore.addedComments]);

  // useEffect(() => {
  //   if (!social?.id) return;
  //   if (!streamStore.removedComments || !streamStore.removedComments[social?.id]) return;
  //   requestAnimationFrame(() => {
  //     const removedIds = streamStore.removedComments[social.id];
  //     setComments((prev) => {
  //       if (prev) {
  //         return prev.filter((c) => !removedIds.includes(c.id));
  //       }
  //       return prev;
  //     });
  //   });
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [streamStore.removedComments]);

  const sideBarStore = useSideBarStore();
  const feedStore = useFeedStore();

  // * 댓글 삭제
  const handleRemoveComment = (commentId: string) => {
    setComments((prev) => prev?.filter((c) => c.id !== commentId) || []);
    feedStore.updatePosts([
      {
        ...post,
        commentCount: Math.max(0, post.commentCount - 1),
      },
    ]);
  };
  // * 댓글 삭제 알림
  const [removeComment, setRemoveComment] = useState<
    SafeComment | SafeReplyComment | null
  >(null);
  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
  const handleOpenRemoveAlert = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setRemoveComment(comment);
    setIsRemoveAlertOpen(true);
  };

  // * 대댓글(답글) 삭제시 replyCount 업데이트
  const handleUpdateReplyCount = (commentId: string, delta: number) => {
    setComments(
      (prev) =>
        prev?.map((c) =>
          c.id === commentId
            ? { ...c, replyCount: Math.max(0, c.replyCount + delta) }
            : c,
        ) || [],
    );
  };

  // * 댓글 신고 다이얼로그
  const [flagComment, setFlagComment] = useState<SafeComment | SafeReplyComment | null>(
    null,
  );
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false);
  const handleOpenFlagDialog = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setFlagComment(comment);
    setIsFlagDialogOpen(true);
  };

  return (
    <>
      {/* 기존 댓글 */}
      <BlurFadeIn>
        {post.commentCount > 0 && (
          <BlurFadeInPlayableContent replayKey={comments === null ? 0 : 1}>
            <div
              className={cn(
                'flex flex-col gap-4.5 rounded-2xl bg-accent/40 px-4 py-5 dark:bg-accent/40',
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
                  onRemove={handleOpenRemoveAlert}
                  onFlag={handleOpenFlagDialog}
                  onReply={onReply}
                  onReplyFlag={handleOpenFlagDialog}
                  onUpdateReplyCount={handleUpdateReplyCount}
                  size={size}
                />
              ))}
              {isLoading && <CommentSkeleton />}
            </div>
          </BlurFadeInPlayableContent>
        )}
        {observerTarget && cursor !== null && !isLoading && <div ref={observerTarget} />}
        {post.commentCount === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground d:hidden">
            {t.words.noComments}
          </p>
        )}
      </BlurFadeIn>

      {/* 삭제/신고 알림 */}
      {post && removeComment && (
        <CommentRemoveAlert
          open={isRemoveAlertOpen}
          onOpenChange={setIsRemoveAlertOpen}
          comment={removeComment}
          onRemove={handleRemoveComment}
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
