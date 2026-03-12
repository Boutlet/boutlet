import { create } from 'zustand';

// * Feed Store
export interface PostDraftStore {
  draft: {
    id: string;
    title: string | null;
    updatedAt: Date;
    document: {
      structure: unknown;
      markdown: string | null;
    } | null;
  } | null;
  setDraft: (draft: PostDraftStore['draft']) => void;
  filesById: Record<
    string,
    {
      id: string;
      mimeType: string | null;
      publicUrl: string | null;
      renderCache: unknown | null;
    }
  >;
  setFilesById: (filesById: PostDraftStore['filesById']) => void;
  attachments: {
    id: string;
    fileId: string;
    blockId: string | null;
    role: string;
    sortOrder: number;
  }[];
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
