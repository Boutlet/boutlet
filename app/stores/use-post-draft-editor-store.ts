import { create } from 'zustand';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

// * Feed Store
export interface PostDraftEditorStore {
  draftId: string | null;
  setDraftId: (draftId: string | null) => void;
  title: string | null;
  setTitle: (title: string | null) => void;
  structure: PostDocumentV1 | null;
  setStructure: (structure: PostDocumentV1 | null) => void;
  updatedAt: string | null;
  setUpdatedAt: (updatedAt: string | null) => void;
}

export const usePostDraftEditorStore = create<PostDraftEditorStore>((set, _get) => ({
  draftId: null,
  setDraftId: (draftId) => set({ draftId }),
  title: null,
  setTitle: (title) => set({ title }),
  structure: null,
  setStructure: (structure) => set({ structure }),
  updatedAt: null,
  setUpdatedAt: (updatedAt) => set({ updatedAt }),
}));
