import { memo, useMemo } from 'react';

import { AssetType } from '~/common/constants';
import type { Ticker } from '~/hooks/use-tickers/types/types';
import { cn } from '~/lib/utils';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import CryptoForexTicker from './crypto-forex-ticker';
import CryptoMainTicker from './crypto-main-ticker';
import CryptoSideTicker from './crypto-side-ticker';

interface Props {
  crypto: ClientAssetStat;
  priceScale: number;
  tickers: Ticker[];
}

export default memo(function CryptoTicker({ crypto, priceScale, tickers }: Props) {
  const isStableCoin = useMemo(() => {
    return crypto.asset.types.includes(AssetType.STABLE);
  }, [crypto.asset.types]);

  return (
    <div className="space-y-5 rounded-xl border pt-2 pr-3 pb-4 pl-1.5 @lg:pt-3 @lg:pr-4 @lg:pb-4 @lg:pl-2.5">
      {/* 메인 티커 */}
      <div>
        <CryptoMainTicker ticker={tickers[0]} crypto={crypto} priceScale={priceScale} />
      </div>
      {tickers.length > 1 && (
        <div className="grid grid-cols-3 gap-x-6 gap-y-2">
          {tickers.slice(1).map((ticker, i) => (
            <CryptoSideTicker
              key={i}
              baseTicker={tickers[0]}
              ticker={ticker}
              priceScale={priceScale}
              className={cn('justify-self-start', {
                'justify-self-end': i === 2 || i === 5,
              })}
            />
          ))}
        </div>
      )}
      {isStableCoin && <CryptoForexTicker crypto={crypto} baseTicker={tickers[0]} />}
    </div>
  );
});
