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
  removeCommentById: (postId: string, commentId: string) => void;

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

  removeCommentById: (postId, commentId) =>
    set((state) => {
      if (state.postId !== postId || !state.comments) return {};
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
      };
    }),

  // reply 관련
  addedReply: null,
  setAddedReply: (reply) => set({ addedReply: reply }),
  editedReply: null,
  setEditedReply: (reply) => set({ editedReply: reply }),
}));
