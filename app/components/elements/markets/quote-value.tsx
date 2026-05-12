import { memo } from 'react';

import { cn, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote: string;
  className?: string;
  symbolClassName?: string;
  minDecimals?: number;
  maxDecimals?: number;
}

export default memo(function QuoteValue({
  value,
  quote,
  className,
  symbolClassName,
  minDecimals = 0,
  maxDecimals = 8,
}: Props) {
  const commaValue = toComma(value, maxDecimals, minDecimals);

  return (
    <span className={cn('text-base', className)}>
      <span className={cn('tabular-nums')}>{commaValue}</span>
      <span className={cn('pl-0.5 text-sm', symbolClassName)}>{quote}</span>
    </span>
  );
});
