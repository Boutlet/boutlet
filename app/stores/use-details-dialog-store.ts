import { create } from 'zustand';

interface DetailsDialogStore {
  open: boolean;
  handleOpenChange: (value: boolean) => void;
  handleOpen: () => void;
  handleClose: () => void;
  toggle: () => void;
}

export const useDetailsDialogStore = create<DetailsDialogStore>((set, get) => ({
  open: false,
  handleOpenChange: (value) => set({ open: value }),
  handleOpen: () => set({ open: true }),
  handleClose: () => set({ open: false }),
  toggle: () => set({ open: !get().open }),
}));
