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
  maxDecimals?: number;
  className?: string;
  valueClassName?: string;
  symbolClassName?: string;
  decimalsClassName?: string;
}

export default memo(function FiatDecimalsValue({
  value,
  quote,
  decimals,
  maxDecimals,
  className,
  valueClassName,
  symbolClassName,
  decimalsClassName,
}: Props) {
  const [currency] = useCurrency();
  const [language] = useLanguage();
  const calcFiat = useCalcFiat();
  const price = calcFiat(value, currency, quote);
  const priceComma = toComma(price, maxDecimals ?? decimals, decimals);
  const [integerPart, decimalPart] = priceComma.split('.');

  return (
    <span className={cn('text-base', className)}>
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
