import { create } from 'zustand';

import type {
  DraftBundleAttachment,
  DraftBundleDraft,
  DraftBundleFile,
} from '~/routes/layouts/components/side-bar/post/editor/types/post-editor.types';

// * Feed Store
export interface PostDraftStore {
  draft: DraftBundleDraft | null;
  setDraft: (draft: PostDraftStore['draft']) => void;
  filesById: Record<string, DraftBundleFile>;
  setFilesById: (filesById: PostDraftStore['filesById']) => void;
  attachments: DraftBundleAttachment[];
  setAttachments: (attachments: PostDraftStore['attachments']) => void;
}

export const usePostDraftStore = create<PostDraftStore>((set, _get) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  filesById: {},
  setFilesById: (filesById) => set({ filesById }),
  attachments: [],
  setAttachments: (attachments) => set({ attachments }),
}));
