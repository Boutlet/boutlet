import { create } from 'zustand';

import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { bts } from '~/lib/utils';

export enum FeedTab {
  NEWS = 'news',
}

// * Feed Store
interface FeedStore {
  feedTab: FeedTab;
  handleFeedTabChange: (value: FeedTab) => void;
  social: ClientSocial | null;
  prevSocialId: string | null;
  handleSocialChange: (value: ClientSocial | null) => void;
  fullscreen: boolean;
  handleFullscreenChange: (value: boolean) => void;
}

export const useFeedStore = create<FeedStore>((set) => ({
  feedTab: FeedTab.NEWS,
  handleFeedTabChange: (value) => set({ feedTab: value }),
  social: null,
  prevSocialId: null,
  handleSocialChange: (value) =>
    set((prev) => {
      return {
        social: value,
        prevSocialId: prev.social?._id ? bts(prev.social?._id) : null,
      };
    }),
  fullscreen: false,
  handleFullscreenChange: (value) => set({ fullscreen: value }),
}));
