import { create } from 'zustand';

import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

export type CryptoListQueriesKey = {
  orderBy?: string;
  keyword?: string;
  networks?: string[];
  group?: string;
};

type CryptoListCache = {
  bookmarkCryptoList: CryptoAsset[];
  cryptoList: CryptoAsset[];
  cursor: string | null;
  queriesKey: CryptoListQueriesKey | null;
};

type CryptoListStore = {
  listScrollTop: number;
  setListScroll: (top: number) => void;
  getListScroll: () => number;
  clearListScroll: () => void;
  shouldRestoreListScroll: boolean;
  requestRestoreListScroll: () => void;
  consumeRestoreListScroll: () => void;

  cache: CryptoListCache | null;
  setCache: (cache: CryptoListCache) => void;
  getCache: (queriesKey: CryptoListQueriesKey) => CryptoListCache | null;
  clearCache: () => void;
};

function queriesKeyEquals(a: CryptoListQueriesKey | null, b: CryptoListQueriesKey) {
  if (!a) return false;
  const networksA = (a.networks ?? []).slice().sort().join(',');
  const networksB = (b.networks ?? []).slice().sort().join(',');
  return (
    (a.orderBy ?? '') === (b.orderBy ?? '') &&
    (a.keyword ?? '') === (b.keyword ?? '') &&
    (a.group ?? '') === (b.group ?? '') &&
    networksA === networksB
  );
}

export const useCryptoListStore = create<CryptoListStore>((set, get) => ({
  listScrollTop: 0,
  setListScroll: (top) => set({ listScrollTop: top }),
  getListScroll: () => get().listScrollTop,
  clearListScroll: () => set({ listScrollTop: 0 }),
  shouldRestoreListScroll: false,
  requestRestoreListScroll: () => set({ shouldRestoreListScroll: true }),
  consumeRestoreListScroll: () => set({ shouldRestoreListScroll: false }),

  cache: null,
  setCache: (cache) => set({ cache }),
  getCache: (queriesKey) => {
    const { cache } = get();
    if (!cache || !queriesKeyEquals(cache.queriesKey, queriesKey)) return null;
    return cache;
  },
  clearCache: () => set({ cache: null, listScrollTop: 0 }),
}));
