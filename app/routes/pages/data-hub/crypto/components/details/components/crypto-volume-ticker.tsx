import numbro from 'numbro';
import { memo, useMemo } from 'react';

import { Currency, Language } from '~/common/config';
import type { Exchange } from '~/common/constants';
import { ExchangeIcon } from '~/components/elements/markets/exchange-icon';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import { cn, toKoreanNumber } from '~/lib/utils';

interface Props {
  exchange: string;
  quote: string;
  volumeQuote24h: number;
  className?: string;
}

export default memo(function CryptoVolumeTicker({
  exchange,
  quote,
  volumeQuote24h,
  className,
}: Props) {
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();
  const volumeFiat = calcFiat(volumeQuote24h, currency, quote);
  const symbol = useMemo(() => (currency === Currency.KRW ? '₩' : '$'), [currency]);

  return (
    <div
      className={cn(
        'flex items-center gap-1 text-[11px] leading-2.75 @sm:text-[13px] @2xl:text-[14px] @2xl:leading-3.5',
        className,
      )}
    >
      <ExchangeIcon
        className="size-3 shrink-0 text-foreground/70 @2xl:size-3.5"
        exchange={exchange as Exchange}
      />
      <p className="break-keep text-foreground/80">
        {currency === Currency.KRW && language === Language.KO ? (
          <span className="tracking-tight tabular-nums">
            {toKoreanNumber(volumeFiat)}
            {/* <span>원</span> */}
          </span>
        ) : (
          <span className="tabular-nums">
            <span className="pr-0.5 text-[11px] @sm:text-[12px]">{symbol}</span>
            {numbro(volumeFiat ?? 0)
              .format({ average: true, mantissa: 2 })
              .toUpperCase()}
          </span>
        )}
      </p>
    </div>
  );
});
