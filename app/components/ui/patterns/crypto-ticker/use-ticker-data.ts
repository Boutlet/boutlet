import { queryOptions, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { cryptoBySymbolApi } from '~/lib/api/data-hub/crypto/crypto.api';
import { cryptoTickersApi } from '~/lib/api/data-hub/crypto/crypto-tickers.api';
import { throwIfAborted, withTimeoutSignal } from '~/lib/fetch';

import {
  TICKER_PRICE_TTL,
  TICKER_VENUE_TTL,
  tickerAssetKey,
  tickerVenueKey,
} from './ticker-model';
import { observeTickerProximity } from './ticker-proximity';

export class TickerLoadError extends Error {
  constructor(public status?: number) {
    super('Ticker data unavailable');
  }
}

export function tickerAssetQueryOptions(assetSlug: string, symbol: string) {
  return queryOptions({
    queryKey: tickerAssetKey(assetSlug, symbol),
    queryFn: async ({ signal }) => {
      const timeout = withTimeoutSignal(10_000, signal);
      try {
        const response = await cryptoBySymbolApi(
          symbol,
          { assetSlug, withMiniChart24h: true },
          timeout.signal,
        );
        throwIfAborted(signal);
        if (!response.ok) throw new TickerLoadError(response.status);
        // Slug is the identity; a same-symbol fallback must never show another asset.
        if (response.data?.slug !== assetSlug || response.data.symbol !== symbol)
          throw new TickerLoadError(404);
        return response.data;
      } finally {
        timeout.cancel();
      }
    },
    staleTime: TICKER_PRICE_TTL,
    gcTime: 10 * 60_000,
    retry: (count, error) =>
      error instanceof TickerLoadError && error.status !== 404 && count < 1,
  });
}
export function tickerVenueQueryOptions(assetSlug: string, symbol: string) {
  return queryOptions({
    queryKey: tickerVenueKey(assetSlug, symbol),
    queryFn: async ({ signal }) => {
      const timeout = withTimeoutSignal(10_000, signal);
      try {
        const response = await cryptoTickersApi(
          { assetSlug, bases: [symbol], type: 'spot', limit: 3 },
          timeout.signal,
        );
        throwIfAborted(signal);
        if (!response.ok) throw new TickerLoadError(response.status);
        return (response.data?.items ?? [])
          .filter(
            (item) =>
              item.base === symbol &&
              Number.isFinite(item.lastPrice) &&
              item.lastPrice > 0,
          )
          .slice(0, 3);
      } finally {
        timeout.cancel();
      }
    },
    staleTime: TICKER_VENUE_TTL,
    gcTime: 5 * 60_000,
    retry: 1,
  });
}

export function useTickerData({
  assetSlug,
  symbol,
  element,
  active,
  open,
}: {
  assetSlug: string;
  symbol: string;
  element: HTMLElement | null;
  active: boolean;
  open: boolean;
}) {
  const [proximity, setProximity] = useState({ near: false, visible: false });
  useEffect(() => {
    if (!active || !element) return;
    return observeTickerProximity(element, setProximity);
  }, [active, element]);
  const asset = useQuery({
    ...tickerAssetQueryOptions(assetSlug, symbol),
    enabled: active && (proximity.near || open),
    refetchInterval: active && (proximity.visible || open) ? TICKER_PRICE_TTL : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: active && (proximity.visible || open),
  });
  const venues = useQuery({
    ...tickerVenueQueryOptions(assetSlug, symbol),
    enabled: active && open && !!asset.data,
    refetchInterval: active && open ? TICKER_VENUE_TTL : false,
    refetchIntervalInBackground: false,
  });
  return { asset, venues };
}
