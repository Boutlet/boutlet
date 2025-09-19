// ? deprecated
import { create } from 'zustand';

import type { ArrowKeyHandler } from '~/hooks/use-arrow-keys';

// * Focusable Grid Store
interface FocusableGridStore extends ArrowKeyHandler {
  columns: number;
  setColumns: (columns: number) => void;
  index: number;
  setIndex: (index: number) => void;
  totalItems: number;
  setTotalItems: (totalItems: number) => void;
  selectedIndex: number;
  setSelectedIndex: (selectedIndex: number) => void;
}

export const useFocusableGridStore = create<FocusableGridStore>((set) => ({
  columns: 1,
  setColumns: (columns) => set({ columns }),
  index: -1,
  setIndex: (index) => set({ index }),
  totalItems: 0,
  setTotalItems: (totalItems) => set({ totalItems }),
  selectedIndex: -1,
  setSelectedIndex: (selectedIndex) => set({ selectedIndex }),

  handleArrowKey: (direction) => {
    set((state) => {
      if (state.index === -1) return { index: 0 };
      let newIndex = state.index;
      switch (direction) {
        case 'up':
          newIndex = Math.max(0, state.index - state.columns);
          break;
        case 'down':
          newIndex = Math.min(state.totalItems - 1, state.index + state.columns);
          break;
        case 'left':
          newIndex = Math.max(0, state.index - 1);
          break;
        case 'right':
          newIndex = Math.min(state.totalItems - 1, state.index + 1);
          break;
        default:
          return state;
      }
      return { index: newIndex };
    });
  },

  handleEscapeKey: () => {
    set({ index: -1 });
  },

  handleEnterKey: () => {
    set((state) => {
      if (state.index >= 0 && state.index < state.totalItems) {
        return { selectedIndex: state.index };
      }
      return state;
    });
  },
}));
