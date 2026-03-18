import { Loader } from 'lucide-react';
import { useState } from 'react';

import type { SafeComment, SafeReplyComment } from '~/common/types/data.types';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { debounce } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import { deleteComment } from '../post-comments/apis/comments-api';
import { useCommentsStore } from '../post-comments/stores/use-comments-store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  comment?: SafeComment | SafeReplyComment;
  onRemoveReply?: (reply: SafeReplyComment) => void;
}

export default function CommentRemoveAlert({
  open,
  onOpenChange,
  comment,
  onRemoveReply,
}: Props) {
  const { t, user } = useRootLoaderData();
  const toast = useToast();
  const [isFetching, setIsFetching] = useState(false);

  // * 낙관적 업데이트: 댓글 스토어에서 삭제, 피드 스토어에서 해당 포스트의 댓글 수 업데이트
  const {
    comments,
    deleteComment: deleteCommentFromStore,
    updateComment,
  } = useCommentsStore();
  const { posts, updatePosts } = useFeedStore();
  const deleteCommentAndUpdatePost = () => {
    if (!comment) return;
    if (comment.parentCommentId) {
      const parentComment = comments.find((c) => c.id === comment.parentCommentId);
      if (!parentComment) return;
      updateComment(comment.parentCommentId, {
        ...parentComment,
        replyCount: Math.max(0, parentComment.replyCount - 1),
        replies: parentComment.replies?.filter((r) => r.id !== comment.id) || null,
      });
      onRemoveReply?.(comment as SafeReplyComment);
    } else {
      deleteCommentFromStore(comment.id);
    }
    const post = posts.find((p) => p.id === comment.postId);
    const decrement = 1 + (comment.replyCount || 0);
    if (!post) return;
    updatePosts([
      {
        ...post,
        commentCount: Math.max(0, post.commentCount - decrement),
      },
    ]);
  };

  // * 댓글 삭제 API 호출
  const removeComment = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    deleteComment({
      postId: comment.postId,
      commentId: comment.id,
      parentCommentId: comment.parentCommentId,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data.error.message || 'Failed to delete comment',
            type: 'error',
          });
          return;
        }
        // 댓글 삭제는 낙관적 처리
        deleteCommentAndUpdatePost();
        onOpenChange(false);
        toast.add({
          title: comment.parentCommentId
            ? t.sideBar.feed.comments.replyDeleted
            : t.sideBar.feed.comments.deleted,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);

  // * 삭제 핸들러
  const handleRemoveComment = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !comment || user.id !== comment.authorId) return;
    removeComment();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.dialogTitles.delete}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {`"${comment.content.slice(0, 10)}${comment.content.length > 10 ? '...' : ''}"${comment.parentCommentId ? t.sideBar.feed.comments.replyWillBeDeleted : t.sideBar.feed.comments.willBeDeleted}`}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" disabled={isFetching} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleRemoveComment}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.words.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
