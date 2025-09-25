import { useCallback, useEffect, useRef, useState } from 'react';

import type { Exchange } from '~/common/constants';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/apis/exchanges/candle-list';

import useEasyFetcher from '../use-easy-fetcher';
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
  const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof loader>((data) => {
    if (data.message) console.error(data.message);
    if (data.items) {
      setCandles(data.items);
    }
    if (isLoading) setIsLoading(false);
    isFetchingRef.current = false;
  });

  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setIsLoading(true);
    requestAnimationFrame(() => {
      fetcher.load(
        `/api/exchanges/candles?${formatQuery({ exchange, base, quote, unit, limit })}`,
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange, base, quote, unit, limit]);

  const crank = useCallback(() => {
    isFetchingRef.current = true;
    requestAnimationFrame(() => {
      fetcher.load(
        `/api/exchanges/candles?${formatQuery({ exchange, base, quote, unit, limit })}`,
      );
    });
  }, [fetcher, exchange, base, quote, unit, limit]);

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
    isFetching,
    candles,
    updateCandles,
    crank,
  };
}
