import { create } from 'zustand';

import type { News } from '~/lib/warehouse/types/news/news.types';

// * Crypto News Store
interface CryptoNewsStore {
  newsList: News[];
  setNewsList: (value: News[]) => void;
  addNewsList: (value: News[]) => void;
  prependNewsList: (value: News[]) => void;
  newsListCursor: string | null;
  setNewsListCursor: (value: string | null) => void;
  newNewsListCount: number | null;
  setNewNewsListCount: (value: number | null) => void;
  addNewNewsListCount: (value: number) => void;

  // 뉴스 상세
  newsDetails: News | null;
  setNewsDetails: (value: News | null) => void;
}

export const useCryptoNewsStore = create<CryptoNewsStore>((set, _get) => ({
  newsList: [],
  setNewsList: (value) => set({ newsList: value }),
  addNewsList: (value) => set((state) => ({ newsList: [...state.newsList, ...value] })),
  prependNewsList: (value) =>
    set((state) => ({ newsList: [...value, ...state.newsList] })),
  newsListCursor: null,
  setNewsListCursor: (value) => set({ newsListCursor: value }),
  newNewsListCount: null,
  setNewNewsListCount: (value) => set({ newNewsListCount: value }),
  addNewNewsListCount: (value) =>
    set((state) => ({
      newNewsListCount: (state.newNewsListCount || 0) + value,
    })),

  // 뉴스 상세
  newsDetails: null,
  setNewsDetails: (value) => set({ newsDetails: value }),
}));
