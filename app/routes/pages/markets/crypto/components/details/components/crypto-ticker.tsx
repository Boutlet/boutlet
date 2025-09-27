import { memo, useMemo } from 'react';

import { AssetType } from '~/common/constants';
import type { Ticker } from '~/hooks/use-tickers/types/types';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import CryptoForexTicker from './crypto-forex-ticker';
import CryptoMainTicker from './crypto-main-ticker';
import CryptoSideTicker from './crypto-side-ticker';

interface Props {
  crypto: ClientAssetStat;
  priceScale: number;
  fst: Ticker;
  snd?: Ticker;
  thd?: Ticker;
  frt?: Ticker;
}

export default memo(function CryptoTicker({
  crypto,
  priceScale,
  fst,
  snd,
  thd,
  frt,
}: Props) {
  const isStableCoin = useMemo(() => {
    return crypto.asset.types.includes(AssetType.STABLE);
  }, [crypto.asset.types]);

  return (
    <div className="space-y-5 rounded-xl border pt-2 pr-3 pb-4 pl-1.5 @lg:pt-3 @lg:pr-4 @lg:pb-4 @lg:pl-2.5">
      {/* 메인 티커 */}
      <div>
        <CryptoMainTicker ticker={fst} crypto={crypto} priceScale={priceScale} />
      </div>
      {(snd || thd || frt) && (
        <div className="flex justify-between">
          {snd && (
            <CryptoSideTicker
              baseTicker={fst}
              ticker={snd}
              crypto={crypto}
              priceScale={priceScale}
            />
          )}
          {thd && (
            <CryptoSideTicker
              baseTicker={fst}
              ticker={thd}
              crypto={crypto}
              priceScale={priceScale}
            />
          )}
          {frt && (
            <CryptoSideTicker
              baseTicker={fst}
              ticker={frt}
              crypto={crypto}
              priceScale={priceScale}
            />
          )}
        </div>
      )}
      {isStableCoin && <CryptoForexTicker crypto={crypto} baseTicker={fst} />}
    </div>
  );
});
