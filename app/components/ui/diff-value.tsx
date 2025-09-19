import { memo } from 'react';

import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { cn, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote?: string;
  priceScale?: number;
  className?: string;
  valueClassName?: string;
  symbolClassName?: string;
  diffClassName?: string;
  diffSymbolClassName?: string;
  baseValue: number;
  baseQuote: string;
}

export default memo(function DiffValue({
  value,
  quote,
  className,
  symbolClassName,
  baseValue,
  baseQuote,
}: Props) {
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();
  const price = calcFiat(value, currency, quote);
  const basePrice = calcFiat(baseValue, currency, baseQuote);
  const diff = price - basePrice;
  const diffPercent = basePrice ? (diff / basePrice) * 100 : 0;

  return (
    <div className={cn('text-right text-xs tracking-wide', className)}>
      <span>{`${diffPercent > 0 ? '+' : ''}${toComma(diffPercent, 2, 2)}`}</span>
      <span className={cn('pl-[0.5px] text-[10px]', symbolClassName)}>%</span>
    </div>
  );
});
