import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Currency } from '~/common/config';
import { Exchange } from '~/common/constants';
import type { SafePost } from '~/common/types/data.types';
import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import MotionCandleChart, { type ChartMode } from '~/components/motion/chart/chart';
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
import { useCurrency } from '~/hooks/use-currency';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import { useCryptoTickersStore } from '~/hooks/use-tickers/stores/use-crypto-tickers-store';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { binanceUnits } from '~/lib/fetchers/binance/binance-util';
import { bitbankUnits } from '~/lib/fetchers/bitbank/bitbank-util';
import { bithumbUnits } from '~/lib/fetchers/bithumb/bithumb-util';
import { coinbaseV3Units } from '~/lib/fetchers/coinbase/coinbase-util';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';
import { krakenUnits } from '~/lib/fetchers/kraken/kraken-util';
import { okxUnits } from '~/lib/fetchers/okx/okx-util';
import { upbitUnits } from '~/lib/fetchers/upbit/upbit-utils';
import { cn, toComma } from '~/lib/utils';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  exchange: string;
  base: string;
  quote: string;
  initialUnit: CommonCandleUnit;
  onUnitChange: (unit: CommonCandleUnit) => void;
  ticker: CryptoTicker;
  posts?: SafePost[];
  className?: string;
  toolsClassName?: string;
}

export default memo(function CryptoChart({
  exchange,
  base,
  quote,
  initialUnit,
  onUnitChange,
  ticker,
  posts,
  className,
  toolsClassName,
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
  const minCandleWidth = useMemo(() => {
    if (width >= 1440) return 5;
    if (width >= 1024) return 4;
    if (width >= 678) return 2;
    if (width >= 425) return 1;
    return 0.5;
  }, [width]);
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
  });

  const [currency] = useCurrency();
  const symbolDecimals = useCryptoTickersStore((s) => s.decimalsMap[base]);
  const baseDecimals = useMemo(() => {
    if (symbolDecimals) {
      if (currency === Currency.USD) return symbolDecimals.USD;
      if (currency === Currency.KRW) return symbolDecimals.KRW;
      return symbolDecimals.JPY;
    }
    return currency === Currency.USD ? 4 : 2;
  }, [symbolDecimals, currency]);
  const prevExchange = useRef<Exchange>(exchange as Exchange);
  const maxDecimals = useRef<number | null>(null);
  const decimals = useMemo(() => {
    if (prevExchange.current !== exchange) {
      prevExchange.current = exchange as Exchange;
      maxDecimals.current = null;
    }
    const comma = toComma(ticker.lastPrice);
    const [_, decimalPart] = comma.split('.');
    if (decimalPart) {
      if (!maxDecimals.current) maxDecimals.current = decimalPart.length;
      maxDecimals.current = Math.max(maxDecimals.current, decimalPart.length);
    }
    return maxDecimals.current ?? baseDecimals ?? 2;
  }, [ticker.lastPrice, baseDecimals, exchange]);

  const [axisR, setAxisR] = useState<null | number>(null);
  const [labelClassName] = useState<string>('text-[9px] leading-[9px]');
  useMemo(() => {
    const maxLength = toComma(ticker.lastPrice).length;
    setAxisR(() => {
      if (maxLength >= 10) {
        return maxLength * 6 - 2;
      }
      if (maxLength >= 9) {
        return maxLength * 6;
      }
      if (maxLength >= 8) {
        return maxLength * 6.5 - maxLength * (1 / 3) + 2;
      }
      if (maxLength >= 5) {
        return maxLength * 7.5 - maxLength * (1 / 3);
      }
      return maxLength * 8 + 5;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker.lastPrice, exchange]);

  useEffect(() => {
    updateCandles(ticker);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker]);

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

  const isMobileOrTablet = useMobileOrTabletQuery();

  return (
    <div ref={ref} className={cn('@container w-full', className)}>
      <div className={cn('mb-4 flex items-center justify-between gap-2', toolsClassName)}>
        <div>
          <ToggleGroup
            value={[unit]}
            defaultValue={['5m']}
            onValueChange={(value) =>
              flushSync(() => {
                onUnitChange(value[0] as CommonCandleUnit);
                handleUnitChange(value[0] as CommonCandleUnit);
              })
            }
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
            onValueChange={(value) => handleModeChange(value[0] as ChartMode)}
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
          decimals={decimals}
          aspectRatio={aspectRatio}
          padding={
            aspectRatio === 1
              ? { top: 8, right: 2, bottom: 8, left: 4 }
              : { top: 8, right: 4, bottom: 8, left: 8 }
          }
          axisR={axisR}
          minCandleWidth={minCandleWidth}
          labelClassName={labelClassName}
          posts={posts}
          avatarSize={isMobileOrTablet ? 32 : 26}
        />
      ) : (
        <Skeleton className="aspect-square h-auto w-full @2xl:aspect-2/1 @5xl:aspect-3/1" />
      )}
    </div>
  );
});
