import { memo } from 'react';

import { Currency, Language } from '~/common/config';
import { ExchangeIcon } from '~/components/ui/exchange-icon';
import FiatValueWithDiff from '~/components/ui/fiat-value-with-diff';
import { cn } from '~/lib/utils';

import type { ClientAsset } from '../../../types/crypto';

interface Props {
  asset: ClientAsset;
  language: Language;
  currency: Currency;
  exchange: string;
  base: string;
  quote: string;
  priceScale: number;
  lastPrice: number;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volume24h: number;
  basePrice: number;
  baseQuote: string;
}

export default memo(function SideTicker({
  // asset,
  language,
  currency,
  exchange,
  base,
  quote,
  priceScale,
  lastPrice,
  // lastPriceChange,
  // lastPriceChangePercent,
  // volume24h,
  basePrice,
  baseQuote,
}: Props) {
  return (
    <div className="inline-flex items-start gap-[2.5px]">
      <ExchangeIcon
        exchange={exchange}
        className="mt-0.5 size-3 text-muted-foreground/70"
      />
      <FiatValueWithDiff
        className={cn('block truncate text-[12px] font-normal text-foreground/80', {
          'tracking-tighter': base === 'BTC',
        })}
        symbolClassName={cn('pr-[1.5px] text-[10px]', {
          'pl-[1.5px]': currency === Currency.KRW && language === Language.KO,
        })}
        diffClassName="text-[9px] text-foreground/60 leading-[9px]"
        diffSymbolClassName="text-[8px]"
        value={lastPrice}
        quote={quote}
        priceScale={priceScale}
        baseValue={basePrice}
        baseQuote={baseQuote}
      />
    </div>
  );
});
