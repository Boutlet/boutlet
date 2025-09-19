import type { RowSelectionState } from '@tanstack/react-table';
import { create } from 'zustand';

interface CollectionRankingStore {
  rowSelection: RowSelectionState;
  setRowSelection: (
    rowSelection: RowSelectionState | ((old: RowSelectionState) => RowSelectionState),
  ) => void;
  clearRowSelection: () => void;
}

export const useCollectionRankingStore = create<CollectionRankingStore>((set, get) => ({
  rowSelection: { '0': true },
  setRowSelection: (rowSelection) =>
    set({
      rowSelection:
        typeof rowSelection === 'function'
          ? rowSelection(get().rowSelection)
          : rowSelection,
    }),
  clearRowSelection: () => set({ rowSelection: { '0': true } }),
}));
