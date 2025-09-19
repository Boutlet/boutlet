import { memo } from 'react';

import { Currency, Language } from '~/common/config';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { cn, decimalPlaces, toComma } from '~/lib/utils';

interface Props {
  value: number;
  quote?: string;
  priceScale?: number;
  className?: string;
  valueClassName?: string;
  symbolClassName?: string;
  decimalsClassName?: string;
}

export default memo(function FiatDecimalsValue({
  value,
  quote,
  priceScale = 100,
  className,
  valueClassName,
  symbolClassName,
  decimalsClassName,
}: Props) {
  const [currency] = useCurrency();
  const [language] = useLanguage();
  const calcFiat = useCalcFiat();
  const minMax = decimalPlaces(
    currency === Currency.KRW ? (priceScale < 100 ? 1 : priceScale / 100) : priceScale,
  );
  const price = toComma(calcFiat(value, currency, quote), minMax, minMax);
  const [integerPart, decimalPart] = price.split('.');

  return (
    <span className={cn('text-base', className)}>
      {currency === Currency.USD && (
        <span className={cn('pr-0.5 text-sm', symbolClassName)}>$</span>
      )}
      {currency === Currency.KRW && language !== Language.KO && (
        <span className={cn('pr-0.5 text-sm', symbolClassName)}>₩</span>
      )}
      <span className={cn('tabular-nums', valueClassName)}>
        {integerPart}
        {decimalPart && (
          <>
            <span>.</span>
            <span className={cn('text-sm tabular-nums', decimalsClassName)}>
              {decimalPart}
            </span>
          </>
        )}
      </span>
      {currency === Currency.KRW && language === Language.KO && (
        <span className={cn('pl-0.5 text-sm', symbolClassName)}>원</span>
      )}
    </span>
  );
});
