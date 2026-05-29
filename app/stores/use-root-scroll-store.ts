// stores/root-scroll.store.ts
import { create } from 'zustand';

type RootScrollStore = {
  rootEl: HTMLDivElement | null;

  setRootEl: (el: HTMLDivElement | null) => void;
  getRootEl: () => HTMLDivElement | null;

  scrollToTop: (behavior?: ScrollBehavior) => void;
  scrollTo: (top: number, behavior?: ScrollBehavior) => void;

  getScrollTop: () => number;
};

export const useRootScrollStore = create<RootScrollStore>((set, get) => ({
  rootEl: null,

  setRootEl: (el) => {
    set({ rootEl: el });
  },

  getRootEl: () => get().rootEl,

  scrollToTop: (behavior = 'smooth') => {
    get().rootEl?.scrollTo({ top: 0, behavior });
  },

  scrollTo: (top, behavior = 'auto') => {
    get().rootEl?.scrollTo({ top, behavior });
  },

  getScrollTop: () => {
    return get().rootEl?.scrollTop ?? 0;
  },
}));
