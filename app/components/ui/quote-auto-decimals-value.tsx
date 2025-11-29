import { memo, useEffect, useMemo, useRef, useState } from 'react';

import { Currency } from '~/common/config';
import { cn, decimalPlaces, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote: string;
  priceScale?: number;
  className?: string;
  symbolClassName?: string;
}

export default memo(function QuoteAutoDecimalsValue({
  value,
  quote,
  priceScale = 100,
  className,
  symbolClassName,
}: Props) {
  const prevQuote = useRef(quote);
  const [minMax, setMinMax] = useState(
    decimalPlaces(
      quote === Currency.KRW || quote === Currency.JPY
        ? priceScale < 100
          ? 1
          : priceScale / 100
        : priceScale,
    ),
  );
  const commaValue = useMemo(() => {
    const comma = toComma(value, 8, 0);
    const [_, decimalPart] = comma.split('.');
    if (decimalPart) {
      setMinMax((prev) => Math.max(prev, decimalPart.length));
    }
    return toComma(value, minMax, minMax);
  }, [value, minMax]);

  useEffect(() => {
    if (prevQuote.current !== quote) {
      setMinMax(
        decimalPlaces(
          quote === Currency.KRW || quote === Currency.JPY
            ? priceScale < 100
              ? 1
              : priceScale / 100
            : priceScale,
        ),
      );
      prevQuote.current = quote;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote]);

  return (
    <span className={cn('text-base', className)}>
      <span
        className={cn('tracking-tight tabular-nums', {
          'tracking-tighter': quote === Currency.JPY,
        })}
      >
        {commaValue}
      </span>
      <span className={cn('pl-0.5 text-sm', symbolClassName)}>{quote}</span>
    </span>
  );
});
