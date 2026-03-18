import { create } from 'zustand';

import type { SafeComment } from '~/common/types/data.types';

interface CommentsStore {
  comments: SafeComment[] | null;
  setComments: (value: SafeComment[] | null) => void;
  addComments: (value: SafeComment[]) => void;
  deleteComment: (commentId: string) => void;
  updateComment: (commentId: string, updatedComment: SafeComment) => void;
}

export const useCommentsStore = create<CommentsStore>((set) => ({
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
}));
