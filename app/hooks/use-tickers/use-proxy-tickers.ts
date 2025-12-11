import Big from 'big.js';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Exchange } from '~/common/constants';
import type { SseHubData } from '~/common/types';
import { useSSE } from '~/hooks/use-sse';
import { debounce } from '~/lib/utils';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import useRootLoaderData from '../use-root-loader-data';
import { useTickerSettings } from '../use-ticker-settings';
import { useToast } from '../use-toast';
import type { ExchangeSlotStore, TickerData } from './types/types';

export default function useProxyTickers(initialTickers?: ClientTicker[]) {
  // * 데이터 및 초기화
  const [tickerStore, setTickerStore] = useState<{ [market: string]: TickerData }>({});
  useEffect(() => {
    if (initialTickers && initialTickers.length > 0) {
      const initialStore: { [market: string]: TickerData } = {};
      for (const ticker of initialTickers) {
        if (tickerStore[ticker.market]) {
          initialStore[ticker.market] = tickerStore[ticker.market];
          continue;
        }
        const openPrice = Big(ticker.lastPrice).minus(ticker.lastPriceChange).toNumber();
        const volumeQuote24h =
          ticker.volumeQuote24h ?? Big(ticker.volume24h).times(openPrice).toNumber();
        initialStore[ticker.market] = {
          market: ticker.market,
          exchange: ticker.exchange,
          type: ticker.type,
          pair: ticker.pair,
          base: ticker.base,
          quote: ticker.quote,
          openPrice,
          prevPrice: ticker.lastPrice,
          lastPrice: ticker.lastPrice,
          lastPriceChange: ticker.lastPriceChange,
          lastPriceChangePercent: ticker.lastPriceChangePercent,
          volume24h: ticker.volume24h,
          volumeQuote24h,
        };
      }
      setTickerStore(initialStore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTickers]);

  // * SSE 연결
  const sseCallback = useCallback(
    ({ data }: { data: SseHubData<{ [market: string]: TickerData }> }) => {
      switch (data.topic) {
        case 'tickers':
          setTickerStore((prevStore) => {
            const updatedData = Object.fromEntries(
              Object.entries(data.data).map(([market, ticker]) => [
                market,
                {
                  ...ticker,
                  prevPrice: prevStore[market]?.lastPrice ?? ticker.lastPrice,
                },
              ]),
            );
            return {
              ...prevStore,
              ...updatedData,
            };
          });
          break;
        default:
          break;
      }
    },
    [],
  );
  const tickerStream = useSSE<SseHubData<{ [market: string]: TickerData }>>(
    '/market/tickers',
    sseCallback,
  );

  useEffect(() => {
    console.log('tickers readyState', tickerStream.readyState);
  }, [tickerStream.readyState]);

  // * 티커 설정 및 북마크
  const [tickerSettings, setTickerSettings] = useTickerSettings();
  const toast = useToast();
  const { t } = useRootLoaderData();
  const [exchangeSlots, setExchangeSlots] = useState<ExchangeSlotStore>(
    tickerSettings.exchanges.reduce(
      (acc, ex, i) => ({ ...acc, [ex]: { slot: i + 1, status: 'idle' } }),
      {},
    ),
  );
  const [bookmarks, setBookmarks] = useState<string[]>(
    () => tickerSettings.bookmarks || [],
  );

  // * 활성화된 거래소 목록
  const exchanges = useMemo(() => {
    return Object.entries(exchangeSlots)
      .filter(([, { slot }]) => slot)
      .sort(([, a], [, b]) => (a.slot < b.slot ? -1 : 1))
      .map(([e]) => e) as Exchange[];
  }, [exchangeSlots]);

  // * 거래소 목록 변경
  const changeExchanges = (exs: Exchange[]) => {
    const newSlots: ExchangeSlotStore = {};
    exs.forEach((ex, i) => {
      newSlots[ex] = { slot: i + 1, status: exchangeSlots[ex]?.status || 'idle' };
    });
    setExchangeSlots(newSlots);
    setTickerSettings({ exchanges: exs });
  };

  // * 북마크 추가
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const toggleBookmark = useCallback(
    debounce((base: string, setter: (value: React.SetStateAction<boolean>) => void) => {
      setBookmarks((prev) => {
        const included = prev.includes(base);
        if (!included && prev.length >= 20) {
          toast.add({
            type: 'warning',
            description: t.toastMessages.bookmarkLimits,
          });
          setter(() => false);
          return prev;
        }
        if (included) {
          const newBookmarks = prev.filter((b) => b !== base);
          setTickerSettings({ bookmarks: newBookmarks });
          return newBookmarks;
        } else {
          const newBookmarks = [...prev, base];
          setTickerSettings({ bookmarks: newBookmarks });
          return newBookmarks;
        }
      });
    }, 500),
    [],
  );

  return {
    tickerStore,
    exchanges,
    changeExchanges,
    bookmarks,
    toggleBookmark,
  };
}
