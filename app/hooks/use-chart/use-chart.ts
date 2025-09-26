import { useEffect, useRef, useState } from 'react';

import type { Exchange } from '~/common/constants';
import type { ChartMode } from '~/components/motion/chart';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

import useCandles from './use-candles';
interface UseChartArgs {
  exchange: string;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  limit?: number;
}

export default function useChart({
  exchange,
  base,
  quote,
  unit: initialUnit,
  limit = 125,
}: UseChartArgs) {
  const [mode, setMode] = useState<ChartMode>('candle');
  const [unit, setUnit] = useState<CommonCandleUnit>(initialUnit);
  const { isLoading, candles, updateCandles, crank } = useCandles({
    exchange: exchange as Exchange,
    base,
    quote,
    unit,
    limit,
  });

  const timeId = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (timeId.current) clearInterval(timeId.current);
    timeId.current = setInterval(() => {
      crank();
    }, 10_000);
    return () => {
      if (timeId.current) clearInterval(timeId.current);
    };
  }, [crank]);

  return {
    isLoading,
    candles,
    updateCandles,
    mode,
    handleModeChange: setMode,
    unit,
    handleUnitChange: setUnit,
  };
}
