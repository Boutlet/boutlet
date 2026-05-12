import { create } from 'zustand';

import type {
  CryptoTickerByMarket,
  CryptoTickerDecimalsMap,
} from '../types/crypto-tickers.types';
import {
  computeCryptoTickerDecimalsMap,
  mergeStickyDecimalsMap,
} from '../utils/compute-crypto-ticker-decimals-map';

let stickyDecimalsAccum: CryptoTickerDecimalsMap = {};

function nextDecimalsMap(tickersByMarket: CryptoTickerByMarket): CryptoTickerDecimalsMap {
  const snap = computeCryptoTickerDecimalsMap(tickersByMarket);
  const merged = mergeStickyDecimalsMap(stickyDecimalsAccum, snap);
  stickyDecimalsAccum = merged;
  return merged;
}

export interface CryptoTickersStore {
  tickersByMarket: CryptoTickerByMarket;
  decimalsMap: CryptoTickerDecimalsMap;
  setTickersByMarket: (
    updater:
      | CryptoTickerByMarket
      | ((prev: CryptoTickerByMarket) => CryptoTickerByMarket),
  ) => void;
  resetCryptoTickers: () => void;
}

export const useCryptoTickersStore = create<CryptoTickersStore>((set) => ({
  tickersByMarket: {},
  decimalsMap: {},
  setTickersByMarket: (updater) =>
    set((state) => {
      const prev = state.tickersByMarket;
      const next =
        typeof updater === 'function'
          ? (updater as (p: CryptoTickerByMarket) => CryptoTickerByMarket)(prev)
          : updater;
      const decimalsMap = nextDecimalsMap(next);
      return { tickersByMarket: next, decimalsMap };
    }),
  resetCryptoTickers: () => {
    stickyDecimalsAccum = {};
    set({ tickersByMarket: {}, decimalsMap: {} });
  },
}));
