import { useEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';

import { Exchange } from '~/common/constants';
import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import MotionCandleChart from '~/components/motion/chart';
import CandleChart from '~/components/svg/links/candle-chart.svg?react';
import LineChart from '~/components/svg/links/line-chart.svg?react';
import { Skeleton } from '~/components/ui/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import useChart from '~/hooks/use-chart/use-chart';
import { useContainerBreakpoints } from '~/hooks/use-container-breakpoint';
import type { Ticker } from '~/hooks/use-tickers/types/types';
import { binanceUnits } from '~/lib/fetchers/binance/binance-util';
import { bitbankUnits } from '~/lib/fetchers/bitbank/bitbank-util';
import { bithumbUnits } from '~/lib/fetchers/bithumb/bithumb-util';
import { coinbaseV3Units } from '~/lib/fetchers/coinbase/coinbase-util';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { krakenUnits } from '~/lib/fetchers/kraken/kraken-util';
import { okxUnits } from '~/lib/fetchers/okx/okx-util';
import { upbitUnits } from '~/lib/fetchers/upbit/upbit-utils';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  exchange: string;
  // type?: ExchangeType;
  base: string;
  quote: string;
  unit: CommonCandleUnit;
  priceScale: number;
  setMiddleware: (
    exchange: Exchange,
    middleware: (ticker: Ticker) => void,
    allReset?: boolean,
  ) => void;
  className?: string;
}

export default function CryptoChart({
  exchange,
  base,
  quote,
  unit: initialUnit,
  priceScale,
  setMiddleware,
  className,
}: Props) {
  const { t } = useCryptoLoaderData();
  const { ref, width } = useContainerBreakpoints();
  const aspectRatio = useMemo(() => {
    if (!width || width <= 0) return 0;
    if (width <= 425) return 1;
    if (width <= 678) return 2;
    if (width <= 1024) return 3;
    if (width <= 1440) return 4;
    return 5;
  }, [width]);
  const limit = useMemo(() => {
    if (!aspectRatio || aspectRatio <= 0) return 0;
    if (aspectRatio === 1) return 50;
    if (aspectRatio === 2) return 100;
    if (aspectRatio === 3) return 150;
    if (aspectRatio === 4) return 175;
    return 200;
  }, [aspectRatio]);
  const {
    isLoading,
    candles,
    updateCandles,
    mode,
    handleModeChange,
    unit,
    handleUnitChange,
  } = useChart({
    exchange,
    base,
    quote,
    unit: initialUnit,
    limit,
  });

  const [axisR, labelClassName] = useMemo(() => {
    if (aspectRatio === 1) {
      if (base === 'BTC') return [52, 'text-[7px]'];
      if (base === 'ETH') return [44, 'text-[7px]'];
      if (base === 'BNB') return [44, 'text-[7px]'];
      if (priceScale > 100000000) return [52, 'text-[7px]'];
      if (priceScale > 1000000) return [49, 'text-[7px]'];
      if (priceScale > 10000) return [46, 'text-[8px]'];
      return [42, 'text-[8px]'];
    }
    if (base === 'BTC') return [58, 'text-[9px]'];
    if (base === 'ETH') return [54, 'text-[10px]'];
    if (base === 'BNB') return [54, 'text-[10px]'];
    if (priceScale > 100000000) return [60, 'text-[8px]'];
    if (priceScale > 1000000) return [57, 'text-[9px]'];
    if (priceScale > 10000) return [54, 'text-[10px]'];
    if (priceScale > 100) return [50, 'text-[10px]'];
    return quote === 'KRW'
      ? ([46, 'text-[10px]'] as const)
      : ([46, 'text-[11px]'] as const);
  }, [aspectRatio, base, quote, priceScale]);
  const ps = useMemo(
    () => (quote === 'KRW' ? priceScale / 100 : priceScale),
    [priceScale, quote],
  );

  useEffect(() => {
    if (exchange && Object.values(Exchange).includes(exchange as Exchange)) {
      setMiddleware(
        exchange as Exchange,
        (ticker) => {
          if (ticker.base === base && ticker.quote === quote) {
            updateCandles(ticker);
          }
        },
        true,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchange, base, quote]);

  const availableUnits = useMemo(() => {
    switch (exchange) {
      case Exchange.COINBASE:
        return coinbaseV3Units;
      case Exchange.BINANCE:
        return binanceUnits;
      case Exchange.UPBIT:
        return upbitUnits;
      case Exchange.BITHUMB:
        return bithumbUnits;
      case Exchange.KRAKEN:
        return krakenUnits;
      case Exchange.OKX:
        return okxUnits;
      case Exchange.BITBANK:
        return bitbankUnits;
      default:
        return [] as CommonCandleUnit[];
    }
  }, [exchange]);

  useEffect(() => {
    if (!availableUnits.includes(unit)) {
      handleUnitChange(availableUnits[1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableUnits]);

  return (
    <div ref={ref} className={cn('@container w-full', className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <ToggleGroup
            value={[unit]}
            defaultValue={['5m']}
            onValueChange={(value) => flushSync(() => handleUnitChange(value[0]))}
            className={className}
            activeClassName="bg-secondary/80"
          >
            {availableUnits.map((un) => (
              <ToggleGroupItem
                key={un}
                size="sm"
                value={un}
                scaleBounce={false}
                className={cn(
                  'h-6.5 w-7.5 min-w-7.5! px-0! text-muted-foreground/80 @xl:h-8 @xl:w-9',
                  {
                    'text-foreground': unit === un,
                    'tracking-tight': un === '10m' || un === '15m' || un === '30m',
                  },
                )}
                disabled={unit === un}
              >
                <span className="text-xs">{un}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div>
          <ToggleGroup
            value={[mode]}
            defaultValue={['candle']}
            onValueChange={(value) => handleModeChange(value[0])}
            className={className}
            activeClassName="bg-secondary/80"
          >
            <TooltipProvider delay={200}>
              <Tooltip>
                <TooltipTrigger>
                  <ToggleGroupItem
                    size="sm"
                    value="line"
                    scaleBounce={false}
                    className={cn(
                      'size-6.5 min-w-6.5! px-0! text-muted-foreground/80 @xl:size-8',
                      {
                        'text-foreground': mode === 'line',
                      },
                    )}
                    disabled={mode === 'line'}
                  >
                    <LineChart className="size-4 @xl:size-5" />
                  </ToggleGroupItem>
                </TooltipTrigger>
                <TooltipContent side="bottom">{t.exchanges.lineChart}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger>
                  <ToggleGroupItem
                    size="sm"
                    value="candle"
                    scaleBounce={false}
                    className={cn(
                      'size-6.5 min-w-6.5! px-0! text-muted-foreground @xl:size-8',
                      {
                        'text-foreground': mode === 'candle',
                      },
                    )}
                    disabled={mode === 'candle'}
                  >
                    <CandleChart className="size-4 @xl:size-5" />
                  </ToggleGroupItem>
                  <TooltipContent side="bottom">{t.exchanges.candleChart}</TooltipContent>
                </TooltipTrigger>
              </Tooltip>
            </TooltipProvider>
          </ToggleGroup>
        </div>
      </div>
      {aspectRatio ? (
        <MotionCandleChart
          isLoading={isLoading}
          candles={candles ?? []}
          exchange={exchange as Exchange}
          pair={`${base}/${quote}`}
          mode={mode}
          priceScale={ps}
          aspectRatio={aspectRatio}
          padding={
            aspectRatio === 1
              ? { top: 8, right: 2, bottom: 8, left: 4 }
              : { top: 8, right: 4, bottom: 8, left: 8 }
          }
          axisR={axisR}
          labelClassName={labelClassName}
        />
      ) : (
        <Skeleton className="aspect-square h-auto w-full @2xl:aspect-2/1 @5xl:aspect-3/1" />
      )}
    </div>
  );
}
