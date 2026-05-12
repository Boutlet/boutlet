import { memo } from 'react';

import { Currency, Language } from '~/common/config';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { cn, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote?: string;
  decimals?: number;
  className?: string;
  valueClassName?: string;
  symbolClassName?: string;
  diffClassName?: string;
  diffSymbolClassName?: string;
  baseValue: number;
  baseQuote: string;
}

export default memo(function FiatValueWithDiff({
  value,
  quote,
  decimals = 2,
  className,
  valueClassName,
  symbolClassName,
  diffClassName,
  diffSymbolClassName,
  baseValue,
  baseQuote,
}: Props) {
  const [currency] = useCurrency();
  const [language] = useLanguage();
  const calcFiat = useCalcFiat();
  const price = calcFiat(value, currency, quote);
  const basePrice = calcFiat(baseValue, currency, baseQuote);
  const diff = price - basePrice;
  const diffPercent = basePrice ? (diff / basePrice) * 100 : 0;

  return (
    <div className={cn('text-base', className)}>
      <div>
        {currency === Currency.USD && (
          <span className={cn('pr-0.5 text-sm', symbolClassName)}>$</span>
        )}
        {currency === Currency.KRW && language !== Language.KO && (
          <span className={cn('pr-0.5 text-sm', symbolClassName)}>₩</span>
        )}
        {currency === Currency.JPY && (
          <span className={cn('pr-0.5 text-sm', symbolClassName)}>¥</span>
        )}
        <span className={cn('tabular-nums', valueClassName)}>
          {toComma(price, decimals, decimals)}
        </span>
        {currency === Currency.KRW && language === Language.KO && (
          <span className={cn('pl-0.5 text-sm', symbolClassName)}>원</span>
        )}
      </div>
      <div className={cn('text-right text-xs tracking-wide', diffClassName)}>
        <span>{`${diffPercent > 0 ? '+' : ''}${toComma(diffPercent, 2, 2)}`}</span>
        <span className={cn('pl-[0.5px] text-[10px]', diffSymbolClassName)}>%</span>
      </div>
    </div>
  );
});
