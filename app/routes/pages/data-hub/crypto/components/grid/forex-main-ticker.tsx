import { memo, useEffect, useRef, useState } from 'react';

import { Currency } from '~/common/config';
import ChangeQuantity from '~/components/ui/change-quantity';
import FiatValue from '~/components/ui/fiat-value';
import QuoteValue from '~/components/ui/quote-value';
import { cn, decimalPlaces } from '~/lib/utils';

interface Props {
  currency: Currency;
  quote: string;
  priceScale?: number;
  diff: number;
  lastPrice: number;
  lastPriceChange: number;
}

export default memo(function ForexMainTicker({
  currency,
  quote,
  priceScale = 10000,
  diff,
  lastPrice,
  lastPriceChange,
}: Props) {
  const [color, setColor] = useState('');
  const isMounted = useRef(false);
  const fadeTimeout = useRef<number | null>(null);

  useEffect(() => {
    if (isMounted && diff) {
      if (fadeTimeout.current) {
        window.clearTimeout(fadeTimeout.current);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setColor(diff > 0 ? 'up' : 'down');
      fadeTimeout.current = window.setTimeout(() => {
        setColor('');
      }, 600);
    } else {
      setColor('');
    }
    isMounted.current = true;
  }, [diff]);

  const minMax = decimalPlaces(
    currency === Currency.KRW ? (priceScale < 100 ? 1 : priceScale / 100) : priceScale,
  );

  return (
    <div className="flex flex-col items-end">
      <FiatValue
        className="mb-0.75 block truncate text-[17px] leading-4.25 text-foreground"
        valueClassName={cn('font-medium transition-colors duration-200 ease-out', {
          'text-positive': color === 'up',
          'text-negative': color === 'down',
        })}
        symbolClassName="text-[13.5px] leading-[13.5px]"
        value={lastPrice}
        quote={quote}
        priceScale={priceScale}
      />
      <div className="flex items-center gap-1">
        <QuoteValue
          className="block truncate text-xs font-normal text-secondary-foreground"
          symbolClassName="text-xs"
          value={lastPrice}
          quote={quote}
        />
      </div>
      <ChangeQuantity
        lastPriceChange={lastPriceChange}
        maxDecimals={minMax}
        minDecimals={minMax}
      />
    </div>
  );
});
