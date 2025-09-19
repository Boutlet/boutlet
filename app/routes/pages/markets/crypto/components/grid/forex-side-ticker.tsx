import { memo } from 'react';

import { Currency } from '~/common/config';
import ChangeQuantity from '~/components/ui/change-quantity';
import FiatValue from '~/components/ui/fiat-value';
import ForexAvatar from '~/components/ui/forex-avatar';
import { decimalPlaces } from '~/lib/utils';

interface Props {
  currency: Currency;
  base: string;
  quote: string;
  priceScale?: number;
  lastPrice: number;
  lastPriceChange: number;
}

export default memo(function ForexSideTicker({
  currency,
  base,
  quote,
  priceScale = 10000,
  lastPrice,
  lastPriceChange,
}: Props) {
  const minMax = decimalPlaces(
    currency === Currency.KRW ? (priceScale < 100 ? 1 : priceScale / 100) : priceScale,
  );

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
          className="block truncate text-[11px] leading-[11px] text-foreground"
          valueClassName="font-medium transition-colors duration-200 ease-out"
          symbolClassName="text-[10px] leading-[10px]"
          value={lastPrice}
          quote={quote}
          priceScale={priceScale}
        />
        <ChangeQuantity
          markClassName="size-[7px]"
          valueClassName="text-[8.5px]"
          lastPriceChange={lastPriceChange}
          maxDecimals={minMax}
          minDecimals={minMax}
        />
      </div>
    </div>
  );
});
