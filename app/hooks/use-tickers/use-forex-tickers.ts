import Big from 'big.js';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Exchange, SEC } from '~/common/constants';
import { cryptoTickersApi } from '~/lib/api/data-hub/crypto/crypto-tickers.api';
import clientCache from '~/lib/client-cache';
import { toMarket } from '~/lib/exchange';

import type useRootLoaderData from '../use-root-loader-data';
import type { CryptoTicker, CryptoTickerByMarket } from './types/crypto-tickers.types';

const KEY_FOREX_TICKERS = 'forex-tickers';

interface UseForexArgs {
  initialRates: ReturnType<typeof useRootLoaderData>['rates'];
}

export default function useForexTickers({ initialRates }: UseForexArgs) {
  const [ratesStore, setRatesStore] = useState<CryptoTickerByMarket>(() => {
    const rs: CryptoTickerByMarket = {};
    const cache = clientCache.get<CryptoTicker[]>(KEY_FOREX_TICKERS);
    if (cache) {
      for (const item of cache) {
        const openPrice = Big(item?.lastPrice ?? 0)
          .minus(item?.lastPriceChange ?? 0)
          .toNumber();
        rs[item.pair] = {
          market: item.market,
          exchange: item.exchange,
          type: item.type,
          pair: item.pair,
          base: item.base,
          quote: item.quote,
          openPrice,
          prevPrice: item.lastPrice,
          lastPrice: item.lastPrice,
          lastPriceChange: item.lastPriceChange,
          lastPriceChangePercent: item.lastPriceChangePercent,
          volume24h: item.volume24h,
          volumeQuote24h: item.volumeQuote24h,
          time: item.time,
        };
      }
    } else {
      Object.entries(initialRates).forEach(([p, rate]) => {
        const base = p.slice(0, 3).toUpperCase();
        const quote = p.slice(3).toUpperCase();
        const { market, exchange, type, pair } = toMarket(Exchange.FX_IDC, base, quote);
        rs[pair] = {
          market,
          exchange: exchange as Exchange,
          type,
          pair,
          base,
          quote,
          openPrice: rate,
          prevPrice: rate,
          lastPrice: rate,
          lastPriceChange: 0,
          lastPriceChangePercent: 0,
          volume24h: 0,
          volumeQuote24h: 0,
          time: 0,
        };
      });
    }
    return rs;
  });

  const [isLoading, setIsLoading] = useState(false);
  const fetchForexTickers = useCallback(() => {
    setIsLoading(true);
    cryptoTickersApi({
      exchanges: [Exchange.FX_IDC],
    })
      .then(({ ok, data }) => {
        if (ok === false)
          return console.error(data.error?.message || 'Crypto list fetch failed');
        if (data.items?.length > 0) {
          setRatesStore((prev) => {
            const newRatesStore = { ...prev };
            for (const item of data.items) {
              newRatesStore[item.pair] = item;
            }
            return newRatesStore;
          });
        }
      })
      .catch((error) => console.error(error))
      .finally(() => setIsLoading(false));
  }, [setRatesStore, setIsLoading]);

  const crank = useCallback(() => {
    if (isLoading) return;
    fetchForexTickers();
  }, [fetchForexTickers, isLoading]);

  const timeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (timeId.current) clearTimeout(timeId.current);
    timeId.current = setInterval(() => {
      crank();
    }, 10 * SEC);
    return () => {
      if (timeId.current) clearInterval(timeId.current);
    };
  }, [crank]);

  return {
    tickers: ratesStore,
    crank,
  };
}
