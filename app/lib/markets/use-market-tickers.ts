import { useEffect, useMemo } from 'react';
import { create } from 'zustand';

import type { WarehouseTicker } from '~/lib/warehouse/types/markets/warehouse-tickers.types';

import {
  type MarketLiveTicker,
  mergeMarketTickers,
  normalizeMarketTicker,
  startMarketTickerStream,
} from './ticker-stream';

const useTickerStore = create<{ tickers: Record<string, MarketLiveTicker> }>(() => ({
  tickers: {},
}));
let streamUsers = 0;
let stopStream: (() => void) | undefined;

function publish(tickers: MarketLiveTicker[]) {
  useTickerStore.setState((state) => {
    const next = mergeMarketTickers(state.tickers, tickers);
    return next === state.tickers ? state : { tickers: next };
  });
}

/** Mount once per market page; rows subscribe independently with useMarketTicker. */
export function useMarketTickerStream(initialTickers: readonly WarehouseTicker[] = []) {
  useEffect(() => {
    publish(
      initialTickers.flatMap((value) => {
        const ticker = normalizeMarketTicker(value);
        return ticker ? [ticker] : [];
      }),
    );
  }, [initialTickers]);
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    streamUsers += 1;
    if (!stopStream) stopStream = startMarketTickerStream({ onTickers: publish });
    return () => {
      streamUsers -= 1;
      if (!streamUsers) {
        stopStream?.();
        stopStream = undefined;
        useTickerStore.setState({ tickers: {} });
      }
    };
  }, []);
}

export function useMarketTicker(
  market: string | null | undefined,
  initialTicker?: WarehouseTicker | null,
) {
  const ticker = useTickerStore((state) => (market ? state.tickers[market] : undefined));
  const initial = useMemo(() => normalizeMarketTicker(initialTicker), [initialTicker]);
  return ticker ?? initial;
}
