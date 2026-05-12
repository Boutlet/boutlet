import { memo } from 'react';

import ChangeQuantity from '~/components/elements/markets/change-quantity';
import FiatValue from '~/components/elements/markets/fiat-value';
import ForexAvatar from '~/components/ui/forex-avatar';

interface Props {
  base: string;
  quote: string;
  decimals?: number;
  lastPrice: number;
  lastPriceChange: number;
}

export default memo(function ForexSideTicker({
  base,
  quote,
  decimals = 2,
  lastPrice,
  lastPriceChange,
}: Props) {
  return (
    <div className="flex w-full items-start justify-between gap-1.5">
      {/* 이름&심볼 */}
      <div className="flex max-w-3/4 items-center gap-2.5">
        <ForexAvatar base={base} quote={quote} size="xs" />
      </div>
      {/* 가격 */}
      <div className="flex shrink-0 flex-col items-end">
        <h5 className="text-[10px] font-normal">
          {base}/{quote}
        </h5>
        <FiatValue
          className="block truncate text-[11px] leading-2.75 text-foreground"
          valueClassName="font-medium transition-colors duration-200 ease-out"
          symbolClassName="text-[10px] leading-[10px]"
          value={lastPrice}
          quote={quote}
          decimals={decimals}
        />
        <ChangeQuantity
          markClassName="size-[7px]"
          valueClassName="text-[8.5px]"
          lastPriceChange={lastPriceChange}
          maxDecimals={decimals}
          minDecimals={decimals}
        />
      </div>
    </div>
  );
});
