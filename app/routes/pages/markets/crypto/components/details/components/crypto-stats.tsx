import type { Ticker } from '~/hooks/use-tickers/types/types';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';
import CryptoCountStat from './crypto-count-stat';
import CryptoNetworks from './crypto-networks';
import CryptoPriceStat from './crypto-price-stat';
import CryptoVolumeAll from './crypto-volume-all';
import CryptoVolumeTicker from './crypto-volume-ticker';

interface Props {
  crypto: ClientAssetStat;
  fst: Ticker;
  snd?: Ticker;
  thd?: Ticker;
  frt?: Ticker;
}

export default function CryptoStats({ crypto, fst, snd, thd, frt }: Props) {
  const { t } = useCryptoLoaderData();

  return (
    <div className="space-y-5 rounded-xl border px-4 py-5">
      {/* 24h 거래금액 */}
      <div className="space-y-1">
        <div className="flex justify-between">
          <p className="text-sm text-muted-foreground/90">{t.details.tradingVolume24h}</p>
          <CryptoVolumeAll volumeUsd24h={crypto.volumeUsd24h} />
        </div>
        <div className="flex justify-between gap-1">
          <CryptoVolumeTicker
            exchange={fst.exchange}
            quote={fst.quote}
            volumeQuote24h={fst.volumeQuote24h}
          />
          {snd && (
            <CryptoVolumeTicker
              exchange={snd.exchange}
              quote={snd.quote}
              volumeQuote24h={snd.volumeQuote24h}
            />
          )}
          {thd && (
            <CryptoVolumeTicker
              exchange={thd.exchange}
              quote={thd.quote}
              volumeQuote24h={thd.volumeQuote24h}
            />
          )}
          {frt && (
            <CryptoVolumeTicker
              exchange={frt.exchange}
              quote={frt.quote}
              volumeQuote24h={frt.volumeQuote24h}
            />
          )}
        </div>
      </div>
      <div className="flex justify-between">
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-[13px] text-muted-foreground/90">
            {t.details.marketCap}
          </p>
          <CryptoPriceStat value={crypto.marketCapUsd} />
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-[13px] text-muted-foreground/90">
            {t.details.circulatingSupply}
          </p>
          <CryptoCountStat value={crypto.circulatingSupply} />
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-[13px] leading-[13px] text-muted-foreground/90">
            {t.words.networks}
          </p>
          <CryptoNetworks asset={crypto.asset} />
        </div>
      </div>
    </div>
  );
}
