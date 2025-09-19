import { memo } from 'react';

import { cn, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote: string;
  className?: string;
  symbolClassName?: string;
  decimalsClassName?: string;
  minDecimals?: number;
  maxDecimals?: number;
}

export default memo(function QuoteDecimalsValue({
  value,
  quote,
  className,
  symbolClassName,
  decimalsClassName,
  minDecimals = 0,
  maxDecimals = 8,
}: Props) {
  const commaValue = toComma(value, maxDecimals, minDecimals);
  const [integerPart, decimalPart] = commaValue.split('.');

  return (
    <span className={cn('text-base', className)}>
      <span className={cn('tabular-nums')}>{integerPart}</span>
      {decimalPart && (
        <>
          <span>.</span>
          <span className={cn('text-sm tabular-nums', decimalsClassName)}>
            {decimalPart}
          </span>
        </>
      )}
      <span className={cn('pl-0.5 text-sm', symbolClassName)}>{quote}</span>
    </span>
  );
});
