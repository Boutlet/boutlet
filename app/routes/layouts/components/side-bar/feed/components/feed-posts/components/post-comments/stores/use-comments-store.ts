import { create } from 'zustand';

import type { SafeComment, SafeReplyComment } from '~/common/types/data.types';

interface CommentsStore {
  postId: string | null;
  setPostId: (value: string | null) => void;

  comments: SafeComment[] | null;
  setComments: (value: SafeComment[] | null) => void;
  addComments: (value: SafeComment[]) => void;
  deleteComment: (commentId: string) => void;
  updateComment: (commentId: string, updatedComment: SafeComment) => void;

  appendComment: (postId: string, comment: SafeComment) => void;
  patchComment: (postId: string, commentId: string, patch: Partial<SafeComment>) => void;
  patchReply: (postId: string, replyId: string, patch: Partial<SafeReplyComment>) => void;
  syncRepliesForParent: (
    postId: string,
    parentCommentId: string,
    replies: SafeReplyComment[],
  ) => void;
  removeCommentById: (postId: string, commentId: string) => void;
  removedReplyId: string | null;
  setRemovedReplyId: (replyId: string | null) => void;

  // reply 관련
  addedReply: SafeReplyComment | null;
  setAddedReply: (reply: SafeReplyComment | null) => void;
  editedReply: SafeReplyComment | null;
  setEditedReply: (reply: SafeReplyComment | null) => void;
}

export const useCommentsStore = create<CommentsStore>((set) => ({
  postId: null,
  setPostId: (value) => set({ postId: value }),

  comments: null,
  setComments: (value) => set({ comments: value }),
  addComments: (value) =>
    set((state) => ({
      comments: state.comments ? [...state.comments, ...value] : value,
    })),
  deleteComment: (commentId) =>
    set((state) => ({
      comments: state.comments?.filter((c) => c.id !== commentId) || null,
    })),
  updateComment: (commentId, updatedComment) =>
    set((state) => ({
      comments:
        state.comments?.map((c) => (c.id === commentId ? updatedComment : c)) || null,
    })),

  appendComment: (postId, comment) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
      if (state.comments.some((c) => c.id === comment.id)) return {};
      if (comment.parentCommentId) return {};
      return { comments: [...state.comments, comment] };
    }),

  patchComment: (postId, commentId, patch) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
      return {
        comments: state.comments.map((c) => {
          if (c.id === commentId) return { ...c, ...patch };
          if (!c.replies?.length) return c;
          return {
            ...c,
            replies: c.replies.map((r) => (r.id === commentId ? { ...r, ...patch } : r)),
          };
        }),
      };
    }),

  patchReply: (postId, replyId, patch) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
      let nextEditedReply: SafeReplyComment | null = null;
      return {
        comments: state.comments.map((c) => {
          if (!c.replies?.length) return c;
          let changed = false;
          const nextReplies = c.replies.map((r) => {
            if (r.id !== replyId) return r;
            changed = true;
            const merged = { ...r, ...patch } as SafeReplyComment;
            nextEditedReply = merged;
            return merged;
          });
          return changed ? { ...c, replies: nextReplies } : c;
        }),
        ...(nextEditedReply ? { editedReply: nextEditedReply } : {}),
      };
    }),

  syncRepliesForParent: (postId, parentCommentId, replies) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
      return {
        comments: state.comments.map((c) => {
          if (c.id !== parentCommentId) return c;
          const prevReplies = c.replies || [];
          if (
            prevReplies.length === replies.length &&
            prevReplies.every(
              (reply, index) =>
                reply.id === replies[index]?.id &&
                reply.updatedAt === replies[index]?.updatedAt &&
                reply.reactionCount === replies[index]?.reactionCount &&
                reply.likeCount === replies[index]?.likeCount &&
                reply.content === replies[index]?.content,
            )
          ) {
            return c;
          }
          return { ...c, replies };
        }),
      };
    }),

  removeCommentById: (postId, commentId) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
      const isReplyRemoval = state.comments.some((c) =>
        c.replies?.some((r) => r.id === commentId),
      );
      return {
        comments: state.comments
          .filter((c) => c.id !== commentId)
          .map((c) => {
            if (!c.replies?.length) return c;
            return {
              ...c,
              replies: c.replies.filter((r) => r.id !== commentId),
            };
          }),
        ...(isReplyRemoval ? { removedReplyId: commentId } : {}),
      };
    }),
  removedReplyId: null,
  setRemovedReplyId: (replyId) => set({ removedReplyId: replyId }),

  // reply 관련
  addedReply: null,
  setAddedReply: (reply) => set({ addedReply: reply }),
  editedReply: null,
  setEditedReply: (reply) => set({ editedReply: reply }),
}));
