import { useCallback, useEffect, useRef, useState } from 'react';

import type { Exchange } from '~/common/constants';
import type { ItemsData } from '~/common/types';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import type { Ticker } from '../use-tickers/types/types';
import { throttleUpdateCandles } from './handlers/update-candle';

interface UseCandlesArgs {
  exchange: Exchange;
  // type?: ExchangeType;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  limit?: number;
}

export default function useCandles({
  exchange,
  base,
  quote,
  unit,
  limit = 125,
}: UseCandlesArgs) {
  const [isLoading, setIsLoading] = useState(false);
  const isFetchingRef = useRef(false);
  const [candles, setCandles] = useState<CommonCandle[]>([]);
  // NOTE: not found 에러 때문에 fetch 함수로 데이터 로드
  const fetchCandles = useCallback(async (query: string) => {
    const data = await fetchJson<ItemsData<CommonCandle>>(
      `/api/exchanges/candles?${query}`,
    );
    return data;
  }, []);

  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);
    const query = formatQuery({ exchange, base, quote, unit, limit });
    fetchCandles(query)
      .then((data) => {
        if (data.items) {
          setCandles(data.items);
        }
        setIsLoading(false);
        isFetchingRef.current = false;
      })
      .catch((error) => {
        console.error(error);
        setIsLoading(false);
        isFetchingRef.current = false;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange, base, quote, unit, limit]);

  const crank = useCallback(() => {
    isFetchingRef.current = true;
    requestAnimationFrame(() => {
      const query = formatQuery({ exchange, base, quote, unit, limit });
      fetchCandles(query)
        .then((data) => {
          if (data.items) {
            setCandles(data.items);
          }
          if (isLoading) setIsLoading(false);
          isFetchingRef.current = false;
        })
        .catch((error) => {
          console.error(error);
          if (isLoading) setIsLoading(false);
          isFetchingRef.current = false;
        });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchCandles, exchange, base, quote, unit, limit]);

  const candlesRef = useRef(candles);
  const unitRef = useRef(unit);
  useEffect(() => {
    candlesRef.current = candles;
  }, [candles]);
  useEffect(() => {
    unitRef.current = unit;
  }, [unit]);

  const updateCandles = (ticker: Ticker) => {
    if (isFetchingRef.current) return;
    throttleUpdateCandles(
      ticker,
      unitRef.current,
      candlesRef.current[candlesRef.current.length - 1],
      setCandles,
    );
  };

  return {
    isLoading,
    candles,
    updateCandles,
    crank,
  };
}
