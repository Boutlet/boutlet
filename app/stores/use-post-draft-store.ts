import { create } from 'zustand';

import type { ChannelPreview } from '~/common/types/data.types';
import type {
  DraftBundleAttachment,
  DraftBundleDraft,
  DraftBundleFile,
  DraftBundleLinkPreview,
  DraftBundlePaywall,
} from '~/lib/api/posts/types/post.types';

// * 포스트 초안 상태 관리 스토어
export interface PostDraftStore {
  draft: DraftBundleDraft | null;
  setDraft: (draft: PostDraftStore['draft']) => void;
  filesById: Record<string, DraftBundleFile>;
  setFilesById: (filesById: PostDraftStore['filesById']) => void;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  setLinkPreviewsById: (linkPreviewsById: PostDraftStore['linkPreviewsById']) => void;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  setPaywallsByKey: (paywallsByKey: PostDraftStore['paywallsByKey']) => void;
  attachments: DraftBundleAttachment[];
  setAttachments: (attachments: PostDraftStore['attachments']) => void;

  channel: ChannelPreview | null;
  setChannel: (channel: PostDraftStore['channel']) => void;
}

export const usePostDraftStore = create<PostDraftStore>((set, _get) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  filesById: {},
  setFilesById: (filesById) => set({ filesById }),
  linkPreviewsById: {},
  setLinkPreviewsById: (linkPreviewsById) => set({ linkPreviewsById }),
  paywallsByKey: {},
  setPaywallsByKey: (paywallsByKey) => set({ paywallsByKey }),
  attachments: [],
  setAttachments: (attachments) => set({ attachments }),

  channel: null,
  setChannel: (channel) => set({ channel }),
}));
