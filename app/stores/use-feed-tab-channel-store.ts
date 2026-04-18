import { create } from 'zustand';

import type { ChannelPreview } from '~/common/types/data.types';

// * Feed Tab Channel Store
export interface FeedTabChannelStore {
  channels: ChannelPreview[];
  setChannels: (channels: ChannelPreview[]) => void;
}

export const useFeedTabChannelStore = create<FeedTabChannelStore>((set, _get) => ({
  channels: [],
  setChannels: (channels: ChannelPreview[]) => set({ channels }),
}));
