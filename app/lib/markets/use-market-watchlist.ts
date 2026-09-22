import { useEffect } from 'react';
import { create } from 'zustand';

import { normalizeMarketSymbol } from './queries';

const STORAGE_KEY = 'boutlet.market.watchlist.v1';
const LIMIT = 20;
export function parseMarketWatchlist(raw: string | null): string[] {
  try {
    const values: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(values)
      ? [
          ...new Set(
            values
              .filter((value): value is string => typeof value === 'string')
              .map(normalizeMarketSymbol)
              .filter((value): value is string => !!value),
          ),
        ].slice(0, LIMIT)
      : [];
  } catch {
    return [];
  }
}
const store = create<{ symbols: string[]; ready: boolean }>(() => ({
  symbols: [],
  ready: false,
}));
export function useMarketWatchlist() {
  const state = store();
  useEffect(() => {
    const load = () => {
      try {
        store.setState({
          symbols: parseMarketWatchlist(localStorage.getItem(STORAGE_KEY)),
          ready: true,
        });
      } catch {
        store.setState({ ready: true });
      }
    };
    if (!store.getState().ready) load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) load();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const toggle = (symbol: string) => {
    const normalized = normalizeMarketSymbol(symbol);
    if (!normalized) return false;
    const current = store.getState().symbols;
    const included = current.includes(normalized);
    if (!included && current.length >= LIMIT) return false;
    const symbols = included
      ? current.filter((item) => item !== normalized)
      : [...current, normalized];
    store.setState({ symbols });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
    } catch {
      /* Memory-only fallback when browser storage is unavailable. */
    }
    return true;
  };
  return { ...state, toggle };
}
