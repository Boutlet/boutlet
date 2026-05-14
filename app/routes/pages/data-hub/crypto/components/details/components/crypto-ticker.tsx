import { memo, useMemo } from 'react';

import { CryptoAssetType } from '~/common/constants';
import useCalcFiat from '~/hooks/use-calc-fiat';
import { useCurrency } from '~/hooks/use-currency';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import CryptoForexTicker from './crypto-forex-ticker';
import CryptoMainTicker from './crypto-main-ticker';
import CryptoSideTicker from './crypto-side-ticker';

interface Props {
  crypto: CryptoAsset;
  decimals: number;
  tickers: CryptoTicker[];
}

export default memo(function CryptoTicker({ crypto, decimals, tickers }: Props) {
  const isStableCoin = useMemo(() => {
    return crypto.types.includes(CryptoAssetType.STABLE);
  }, [crypto.types]);
  const [currency] = useCurrency();
  const calcFiat = useCalcFiat();
  const price = calcFiat(tickers[0].lastPrice, currency, tickers[0].quote);
  const priceMinMax = price.toFixed(decimals);
  const maxLength = Math.max(
    priceMinMax.length,
    ...tickers.map((ticker) => ticker.lastPrice.toString().length),
  );

  return (
    <div className="mx-2 space-y-5 rounded-xl border pt-2 pr-3 pb-4 pl-1.5 @sm:mx-4 @md:mx-0 @lg:pt-3 @lg:pr-4 @lg:pb-4 @lg:pl-2.5">
      {/* 메인 티커 */}
      <div>
        <CryptoMainTicker ticker={tickers[0]} crypto={crypto} decimals={decimals} />
      </div>
      {tickers.length > 1 && (
        <div
          className={cn(
            'grid grid-cols-[auto_1fr_auto] gap-y-2 @4xl:grid-cols-3 @4xl:gap-x-10',
            {
              '@4xl:gap-x-9': maxLength === 5,
              '@4xl:gap-x-7': maxLength === 6,
              '@4xl:gap-x-5.5': maxLength === 7,
              '@4xl:gap-x-4': maxLength === 8,
              '@4xl:gap-x-3': maxLength >= 9,
            },
          )}
        >
          {tickers.slice(1).map((ticker, i) => (
            <CryptoSideTicker
              key={i}
              baseTicker={tickers[0]}
              ticker={ticker}
              decimals={decimals}
              className="justify-center @4xl:w-full @4xl:justify-between @4xl:justify-self-end"
            />
          ))}
        </div>
      )}
      {isStableCoin && <CryptoForexTicker crypto={crypto} baseTicker={tickers[0]} />}
    </div>
  );
});
