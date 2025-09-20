import numbro from 'numbro';
import { memo, useMemo } from 'react';

import { Currency, Language } from '~/common/config';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { toKoreanNumber } from '~/lib/utils';

interface Props {
  value: number;
}

export default memo(function CryptoPriceStat({ value }: Props) {
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();
  const valueFiat = calcFiat(value, currency, 'USD');
  const symbol = useMemo(() => (currency === Currency.KRW ? '₩' : '$'), [currency]);

  return (
    <p className="text-[13px] leading-[13px] font-normal text-foreground/90">
      {currency === Currency.KRW && language === Language.KO ? (
        <span className="tracking-tight tabular-nums">
          {toKoreanNumber(valueFiat)}
          {/* <span>원</span> */}
        </span>
      ) : (
        <span className="tabular-nums">
          <span className="pr-0.5 text-[11px]">{symbol}</span>
          {numbro(valueFiat ?? 0)
            .format({ average: true, mantissa: 2 })
            .toUpperCase()}
        </span>
      )}
    </p>
  );
});
