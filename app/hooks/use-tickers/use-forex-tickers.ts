import Big from 'big.js';
import { useEffect, useRef, useState } from 'react';

import { Exchange, ExchangeType, SEC } from '~/common/constants';
import clientCache from '~/lib/client-cache';
import { toMarket } from '~/lib/exchange';
import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/apis/exchanges/ticker-list';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import useEasyFetcher from '../use-easy-fetcher';
import type useRootLoaderData from '../use-root-loader-data';
import type { TickerStore } from './types/types';

const KEY_FOREX_TICKERS = 'forex-tickers';

interface UseForexArgs {
  initialRates: ReturnType<typeof useRootLoaderData>['rates'];
}

export default function useForexTickers({ initialRates }: UseForexArgs) {
  const [ratesStore, setRatesStore] = useState<TickerStore>(() => {
    const rs: TickerStore = {};
    const cache = clientCache.get<ClientTicker[]>(KEY_FOREX_TICKERS);
    if (cache) {
      for (const item of cache) {
        const openPrice = Big(item.lastPrice).minus(item.lastPriceChange).toNumber();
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
          time: item.time?.getTime() ?? item.updatedAt.getTime(),
        };
      }
    } else {
      Object.entries(initialRates).forEach(([p, rate]) => {
        const base = p.slice(0, 3).toUpperCase();
        const quote = p.slice(3).toUpperCase();
        const pair = `${base}-${quote}`;
        rs[pair] = {
          market: toMarket(Exchange.FX_IDC, pair, ExchangeType.SPOT),
          exchange: Exchange.FX_IDC,
          type: ExchangeType.SPOT,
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

  const { fetcher, isLoading } = useEasyFetcher<typeof loader>((data) => {
    if (data.message) return console.error(data.message);
    if (data.items) {
      setRatesStore((prev) => {
        const newRateStore = { ...prev };
        for (const item of data.items) {
          const prevRate = prev[item.pair];
          if (!prevRate) continue;
          const openPrice = Big(item.lastPrice).minus(item.lastPriceChange).toNumber();
          const prevPrice = prevRate.lastPrice;
          newRateStore[item.pair] = {
            market: item.market,
            exchange: item.exchange,
            type: item.type,
            pair: item.pair,
            base: item.base,
            quote: item.quote,
            openPrice,
            prevPrice,
            lastPrice: item.lastPrice,
            lastPriceChange: item.lastPriceChange,
            lastPriceChangePercent: item.lastPriceChangePercent,
            volume24h: item.volume24h,
            volumeQuote24h: item.volumeQuote24h,
            time: item.time?.getTime() ?? item.updatedAt.getTime(),
          };
        }
        return newRateStore;
      });
      clientCache.set(KEY_FOREX_TICKERS, data.items);
    }
  });

  const crank = () => {
    if (isLoading) return;
    fetcher.load(
      `/api/exchanges/tickers?${formatQuery({
        exchanges: [Exchange.FX_IDC],
      })}`,
    );
  };

  const timeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (timeId.current) clearTimeout(timeId.current);
    timeId.current = setInterval(() => {
      crank();
    }, 10 * SEC);
    return () => {
      if (timeId.current) clearInterval(timeId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    tickers: ratesStore,
    crank,
  };
}
