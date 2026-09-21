import { useCallback, useEffect, useRef, useState } from 'react';

import type { Exchange } from '~/common/constants';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

import { normalizeMarketCandles, updateMarketCandles } from './candle-updates';
import type { MarketLiveTicker } from './ticker-stream';

type CandleState = {
  key: string;
  candles: CommonCandle[];
  isLoading: boolean;
  error: Error | null;
};
const EMPTY_CANDLES: CommonCandle[] = [];

export function useMarketCandles({
  exchange,
  base,
  quote,
  unit,
  limit = 200,
  ticker,
}: {
  exchange: Exchange;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  limit?: number;
  ticker?: MarketLiveTicker | null;
}) {
  const key = new URLSearchParams({
    exchange,
    base,
    quote,
    unit,
    limit: String(limit),
  }).toString();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<CandleState>({
    key,
    candles: [],
    isLoading: true,
    error: null,
  });
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastRefreshAt = useRef(0);
  const refresh = useCallback(() => {
    lastRefreshAt.current = Date.now();
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 15_000);
    setState((previous) => ({
      key,
      candles: previous.key === key ? previous.candles : [],
      isLoading: true,
      error: null,
    }));
    void (async () => {
      try {
        const response = await fetch(`/resources/markets/candles?${key}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`Candles request failed (${response.status})`);
        const body: unknown = await response.json();
        if (
          !body ||
          typeof body !== 'object' ||
          !('items' in body) ||
          !Array.isArray(body.items)
        )
          throw new Error('Invalid candles response');
        const candles = normalizeMarketCandles(body.items, limit);
        if (active) setState({ key, candles, isLoading: false, error: null });
      } catch (error) {
        if (active)
          setState((previous) => ({
            ...previous,
            isLoading: false,
            error: error instanceof Error ? error : new Error('Candles request failed'),
          }));
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [key, limit, revision]);

  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', resume);
    // Tickers contain rolling 24h volume, not individual candle volume. Refresh
    // authoritative OHLCV periodically instead of deriving inaccurate volume.
    const timer = setInterval(resume, 60_000);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [refresh]);

  useEffect(() => {
    if (
      !ticker ||
      ticker.exchange !== exchange ||
      ticker.base !== base ||
      ticker.quote !== quote ||
      ticker.type !== 'spot'
    )
      return;
    const previous = stateRef.current;
    if (previous.key !== key || previous.isLoading) return;
    const next = updateMarketCandles(previous.candles, ticker, unit, limit);
    if (next.needsRefresh && Date.now() - lastRefreshAt.current > 15_000) refresh();
    else if (next.candles !== previous.candles)
      setState({ ...previous, candles: next.candles });
  }, [ticker, exchange, base, quote, key, unit, limit, refresh, state.isLoading]);

  return {
    candles: state.key === key ? state.candles : EMPTY_CANDLES,
    isLoading: state.key !== key || state.isLoading,
    error: state.key === key ? state.error : null,
    refresh,
  };
}
