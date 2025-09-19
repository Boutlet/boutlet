import { memo, useEffect, useRef, useState } from 'react';

import { AssetType } from '~/common/constants';
import ChangePercent from '~/components/ui/change-percent';
import ChangeQuantity from '~/components/ui/change-quantity';
import { ExchangeIcon } from '~/components/ui/exchange-icon';
import FiatValue from '~/components/ui/fiat-value';
import QuoteValue from '~/components/ui/quote-value';
import { cn } from '~/lib/utils';

import type { ClientAsset, ClientAssetStat } from '../../../types/crypto';

interface Props {
  asset: ClientAsset;
  assetStat: Omit<ClientAssetStat, 'asset'>;
  exchange?: string;
  base: string;
  quote: string;
  priceScale: number;
  diff: number;
  lastPrice: number;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volume24h: number;
}

export default memo(function MainTicker({
  asset,
  // assetStat,
  exchange,
  // base,
  quote,
  priceScale,
  diff,
  lastPrice,
  lastPriceChange,
  lastPriceChangePercent,
  // volume24h,
}: Props) {
  const [color, setColor] = useState('');
  const isMounted = useRef(false);
  const fadeTimeout = useRef<number | null>(null);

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

  const isStableCoin = asset?.types.includes(AssetType.STABLE);

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex flex-col items-end">
        <FiatValue
          className="mb-[3px] block truncate text-[17px] leading-[17px] text-foreground"
          valueClassName={cn('font-medium transition-colors duration-200 ease-out', {
            'text-positive': color === 'up',
            'text-negative': color === 'down',
          })}
          symbolClassName="text-[13.5px] leading-[13.5px]"
          value={lastPrice}
          quote={quote}
          priceScale={priceScale}
        />
        <div className="flex items-center gap-1">
          {exchange && (
            <ExchangeIcon
              exchange={exchange}
              className="size-3 text-muted-foreground/70"
            />
          )}
          <QuoteValue
            className="block truncate text-xs font-normal text-secondary-foreground"
            symbolClassName="text-xs"
            value={lastPrice}
            quote={quote}
          />
        </div>

        {isStableCoin ? (
          <ChangeQuantity lastPriceChange={lastPriceChange} />
        ) : (
          <ChangePercent lastPriceChangePercent={lastPriceChangePercent} />
        )}
      </div>
    </div>
  );
});
