import { memo, useEffect, useRef, useState } from 'react';

import { Currency, Language } from '~/common/config';
import DiffValue from '~/components/ui/diff-value';
// import { AssetType } from '~/common/constants';
import { ExchangeIconExternal } from '~/components/ui/exchange-icon';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import QuoteAutoDecimalsValue from '~/components/ui/quote-auto-decimals-value';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useCurrency } from '~/hooks/use-currency';
import { useLanguage } from '~/hooks/use-language';
import type { Ticker } from '~/hooks/use-tickers/types/types';
import { cn } from '~/lib/utils';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  crypto: ClientAssetStat;
  baseTicker: Ticker;
  ticker: Ticker;
  priceScale: number;
}

export default memo(function CryptoSideTicker({
  // crypto,
  baseTicker,
  ticker,
  priceScale,
}: Props) {
  const { t } = useCryptoLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();
  const [color, setColor] = useState('');
  const isMounted = useRef(false);
  const fadeTimeout = useRef<number | null>(null);
  const diff = ticker.lastPrice - (ticker.prevPrice ?? ticker.lastPrice);

  useEffect(() => {
    if (isMounted && diff) {
      if (fadeTimeout.current) {
        window.clearTimeout(fadeTimeout.current);
      }
      setColor(diff > 0 ? 'up' : 'down');
      fadeTimeout.current = window.setTimeout(() => {
        setColor('');
      }, 600);
    } else {
      setColor('');
    }
    isMounted.current = true;
  }, [diff]);

  // const isStableCoin = crypto.asset.types.includes(AssetType.STABLE);

  return (
    <div
      className={cn('inline-flex items-start gap-[1px] @lg:gap-[2px]', {
        '@lg:gap-[1px]': currency === Currency.KRW && language === Language.KO,
      })}
    >
      <Tooltip>
        <TooltipTrigger>
          <ExchangeIconExternal
            size="icon-tight"
            exchange={ticker.exchange}
            base={ticker.base}
            quote={ticker.quote}
          />
        </TooltipTrigger>
        <TooltipContent>{t.links[ticker.exchange]}</TooltipContent>
      </Tooltip>
      <div className="flex flex-col items-end gap-[2px] @lg:gap-[3px]">
        <FiatDecimalsValue
          className={cn(
            'mb-[2px] block truncate text-[12px] leading-[12px] text-foreground @lg:text-[14px] @lg:leading-[14px]',
            {
              'text-[11px] leading-[12px] tracking-tight @lg:text-[13px] @lg:leading-[14px]':
                currency === Currency.KRW && ticker.base === 'ETH',
              'text-[10px] leading-[12px] tracking-tighter @lg:text-[13px] @lg:leading-[14px]':
                currency === Currency.KRW && ticker.base === 'BTC',
            },
          )}
          valueClassName={cn('font-medium transition-colors duration-200 ease-out', {
            'text-positive/80': color === 'up',
            'text-negative/80': color === 'down',
          })}
          decimalsClassName={cn(
            'text-[11px] leading-[11px] font-medium transition-colors duration-200 ease-out @lg:text-[13px] @lg:leading-[13px]',
            {
              'text-positive/80': color === 'up',
              'text-negative/80': color === 'down',
            },
          )}
          symbolClassName={cn(
            'pr-[1px] text-[10px] leading-[10px] @lg:text-[11px] @lg:leading-[12px]',
            {
              'pr-0 pl-[1px]': currency === Currency.KRW && language === Language.KO,
            },
          )}
          value={ticker.lastPrice}
          quote={ticker.quote}
          priceScale={priceScale}
        />
        <QuoteAutoDecimalsValue
          className={cn(
            'block truncate text-[10px] leading-[10px] font-medium text-foreground/60 @lg:text-[12px] @lg:leading-[12px]',
            {
              'text-[9px] leading-[9px] tracking-tight @lg:text-[11px] @lg:leading-[11px]':
                ticker.base === 'BTC',
            },
          )}
          symbolClassName={cn('pl-[1px] text-[9px] @lg:text-[11px]', {
            'text-[8px] tracking-tighter @lg:text-[10px]': ticker.base === 'BTC',
          })}
          value={ticker.lastPrice}
          quote={ticker.quote}
          priceScale={priceScale}
        />
        <DiffValue
          className="text-[9px] leading-[9px] text-foreground/60 @lg:text-[11px] @lg:leading-[11px]"
          symbolClassName="text-[8px] @lg:text-[8px]"
          value={ticker.lastPrice}
          quote={ticker.quote}
          baseValue={baseTicker.prevPrice}
          baseQuote={baseTicker.quote}
        />
      </div>
    </div>
  );
});
