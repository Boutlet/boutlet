import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { cn } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';
import CryptoCountStat from './crypto-count-stat';
import CryptoNetworks from './crypto-networks';
import CryptoPriceStat from './crypto-price-stat';
// import CryptoVolumeAll from './crypto-volume-all';
import CryptoVolumeTicker from './crypto-volume-ticker';

interface Props {
  crypto: CryptoAsset;
  tickers: CryptoTicker[];
}

export default function CryptoStats({ crypto, tickers }: Props) {
  const { t } = useCryptoLoaderData();

  return (
    <div className="space-y-5 rounded-xl border px-4 py-5">
      {/* 24h 거래금액 */}
      <div className="space-y-1.25">
        <div className="flex justify-between">
          <p className="text-sm text-muted-foreground/90">{t.details.tradingVolume24h}</p>
          {/* <CryptoVolumeAll volumeUsd24h={crypto.stats?.volume24h ?? 0} /> */}
        </div>
        <div className="grid grid-cols-4 gap-x-8 gap-y-2">
          {tickers.map((ticker, i) => (
            <CryptoVolumeTicker
              key={i}
              exchange={ticker.exchange}
              quote={ticker.quote}
              volumeQuote24h={ticker.volumeQuote24h}
              className={cn('justify-self-start', {
                'justify-self-end': i === 3 || i === 7,
              })}
            />
          ))}
        </div>
      </div>
      <div className="flex justify-between">
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-3.25 text-muted-foreground/90">
            {t.details.marketCap}
          </p>
          <CryptoPriceStat value={crypto.stats?.marketCap ?? 0} />
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-3.25 text-muted-foreground/90">
            {t.details.circulatingSupply}
          </p>
          <CryptoCountStat value={crypto.stats?.circulatingSupply ?? 0} />
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-3.25 text-muted-foreground/90">
            {t.words.networks}
          </p>
          <CryptoNetworks crypto={crypto} />
        </div>
      </div>
    </div>
  );
}
