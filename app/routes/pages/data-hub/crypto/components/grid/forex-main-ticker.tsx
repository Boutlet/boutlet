import { memo, useEffect, useRef, useState } from 'react';

import ChangeQuantity from '~/components/elements/markets/change-quantity';
import FiatValue from '~/components/elements/markets/fiat-value';
import QuoteValue from '~/components/elements/markets/quote-value';
import { cn } from '~/lib/utils';

interface Props {
  quote: string;
  decimals?: number;
  diff: number;
  lastPrice: number;
  lastPriceChange: number;
}

export default memo(function ForexMainTicker({
  quote,
  decimals = 2,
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
        decimals={decimals}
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
        maxDecimals={decimals}
        minDecimals={decimals}
      />
    </div>
  );
});
