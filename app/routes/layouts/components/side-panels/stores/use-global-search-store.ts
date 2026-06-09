import { create } from 'zustand';

// * Agent Store
export interface GlobalSearchStore {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useGlobalSearchStore = create<GlobalSearchStore>((set, _get) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
