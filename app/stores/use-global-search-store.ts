import { create } from 'zustand';

// * Global Search Store
interface GlobalSearchStore {
  open: boolean;
  handleOpenChange: (isOpen: boolean) => void;
}

export const useGlobalSearchStore = create<GlobalSearchStore>((set) => ({
  open: false,
  handleOpenChange: (isOpen) => set({ open: isOpen }),
}));
