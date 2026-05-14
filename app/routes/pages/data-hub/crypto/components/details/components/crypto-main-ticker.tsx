import { memo, useEffect, useRef, useState } from 'react';

import { Currency } from '~/common/config';
import { CryptoAssetType } from '~/common/constants';
import ChangePercent from '~/components/elements/markets/change-percent';
import ChangeQuantity from '~/components/elements/markets/change-quantity';
import { ExchangeIconExternal } from '~/components/elements/markets/exchange-icon';
import QuoteAutoDecimalsValue from '~/components/elements/markets/quote-auto-decimals-value';
import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useCurrency } from '~/hooks/use-currency';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  crypto: CryptoAsset;
  ticker: CryptoTicker;
  decimals: number;
}

export default memo(function CryptoMainTicker({ crypto, ticker, decimals }: Props) {
  const { t } = useCryptoLoaderData();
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setColor(diff > 0 ? 'up' : 'down');
      fadeTimeout.current = window.setTimeout(() => {
        setColor('');
      }, 600);
    } else {
      setColor('');
    }
    isMounted.current = true;
  }, [diff]);

  const isStableCoin = crypto.types.includes(CryptoAssetType.STABLE);

  return (
    <div className="flex items-center justify-between">
      <div
        className={cn('flex items-center gap-1.5', {
          'gap-0!': currency === Currency.KRW && ticker.base === 'BTC',
        })}
      >
        <Tooltip>
          <TooltipTrigger>
            <ExchangeIconExternal
              size="icon-2xl-fit"
              exchange={ticker.exchange}
              base={ticker.base}
              quote={ticker.quote}
            />
          </TooltipTrigger>
          <TooltipContent>{t.links[ticker.exchange]}</TooltipContent>
        </Tooltip>
        <div className="flex flex-col items-end">
          <QuoteAutoDecimalsValue
            className={cn(
              'mb-px block truncate text-[14px] leading-3.5 font-medium text-foreground/80 @lg:text-[16px] @lg:leading-4',
              {
                'mb-0.75 text-[13px] leading-3 tracking-tight @sm:text-[14px] @lg:text-[15px] @lg:leading-3.5':
                  ticker.base === 'BTC',
              },
            )}
            symbolClassName={cn('text-xs @lg:text-sm', {
              'text-[11px] tracking-tighter @sm:text-[12px] @lg:text-[13px]':
                ticker.base === 'BTC',
            })}
            value={ticker.lastPrice}
            quote={ticker.quote}
            decimals={decimals}
          />
          {isStableCoin ? (
            <ChangeQuantity
              valueClassName="text-[10px] leading-[10px] @lg:text-[12px] @lg:leading-[12px] text-normal font-medium"
              lastPriceChange={ticker.lastPriceChange}
            />
          ) : (
            <ChangePercent
              valueClassName="text-[10px] leading-[10px] @lg:text-[12px] @lg:leading-[12px] text-normal font-medium"
              lastPriceChangePercent={ticker.lastPriceChangePercent}
            />
          )}
        </div>
      </div>

      <div>
        <FiatDecimalsValue
          className={cn('block truncate text-2xl text-foreground @lg:text-3xl', {
            'tracking-tight': currency === Currency.KRW && ticker.base === 'BTC',
          })}
          valueClassName={cn('font-semibold transition-colors duration-200 ease-out', {
            'text-positive': color === 'up',
            'text-negative': color === 'down',
          })}
          decimalsClassName={cn(
            'text-[21px] font-medium transition-colors duration-200 ease-out @lg:text-[27px]',
            {
              'text-positive': color === 'up',
              'text-negative': color === 'down',
            },
          )}
          symbolClassName="text-xl @lg:text-2xl"
          value={ticker.lastPrice}
          quote={ticker.quote}
          decimals={decimals}
        />
      </div>
    </div>
  );
});
