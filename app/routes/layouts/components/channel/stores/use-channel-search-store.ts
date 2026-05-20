import { create } from 'zustand';

// * Channel Search Store
export interface ChannelSearchStore {
  loginOpen: boolean;
  setLoginOpen: (open: boolean) => void;
}

export const useChannelSearchStore = create<ChannelSearchStore>((set, _get) => ({
  loginOpen: false,
  setLoginOpen: (open) => set({ loginOpen: open }),
}));
