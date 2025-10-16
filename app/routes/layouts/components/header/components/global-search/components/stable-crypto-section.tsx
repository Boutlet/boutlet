import { useMemo } from 'react';

import { OrderBy } from '~/common/constants';
import GlobalForexItem from '~/components/ui/global-forex-item';
import GlobalStableItem from '~/components/ui/global-stable-item';
import { useCurrency } from '~/hooks/use-currency';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

interface Props {
  stableAssetStats: ClientAssetStat[];
  stableTickers: ClientTicker[];
  onClose: () => void;
}

export default function StableCryptoSection({
  stableAssetStats,
  stableTickers,
  onClose,
}: Props) {
  const { t } = useRootLoaderData();
  const [currency] = useCurrency();
  const tickers = useMemo(() => {
    const usdcKrwTicker = stableTickers.find((ticker) => ticker.pair === 'USDC-KRW');
    const usdtKrwTicker = stableTickers.find((ticker) => ticker.pair === 'USDT-KRW');
    const usdcUsdtTicker = stableTickers.find((ticker) => ticker.pair === 'USDC-USDT');
    const usdtUsdTicker = stableTickers.find((ticker) => ticker.pair === 'USDT-USD');
    const usdKrwTicker = stableTickers.find((ticker) => ticker.pair === 'USD-KRW');
    const eurUsdTicker = stableTickers.find((ticker) => ticker.pair === 'EUR-USD');
    const usdJpyTicker = stableTickers.find((ticker) => ticker.pair === 'USD-JPY');
    const daiJpyTicker = stableTickers.find((ticker) => ticker.pair === 'DAI-JPY');
    return {
      usdcKrw: usdcKrwTicker,
      usdtKrw: usdtKrwTicker,
      usdcUsdt: usdcUsdtTicker,
      usdtUsd: usdtUsdTicker,
      usdKrw: usdKrwTicker,
      eurUsd: eurUsdTicker,
      usdJpy: usdJpyTicker,
      daiJpy: daiJpyTicker,
    };
  }, [stableTickers]);
  const usdcTicker = useMemo(() => {
    return currency === 'KRW' ? tickers.usdcKrw : tickers.usdcUsdt;
  }, [currency, tickers]);
  const usdtTicker = useMemo(() => {
    return currency === 'KRW' ? tickers.usdtKrw : tickers.usdtUsd;
  }, [currency, tickers]);

  // JPY
  const daiAssetStat = useMemo(() => {
    return stableAssetStats.find((assetStat) => assetStat.asset.symbol === 'DAI');
  }, [stableAssetStats]);
  const daiTicker = useMemo(() => {
    return tickers.daiJpy;
  }, [tickers]);

  return (
    <section className="pb-5">
      <h2 className="mb-3 text-lg font-medium">{t.header.global.stablecoins}</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {currency !== 'JPY' &&
          stableAssetStats
            .slice(currency === 'KRW' ? 0 : 1, currency === 'KRW' ? 2 : 3)
            .reverse()
            .map((assetStat, i) => (
              <GlobalStableItem
                key={i}
                asset={assetStat.asset}
                assetStat={assetStat}
                ticker={
                  assetStat.asset.symbol === 'USDC'
                    ? usdcTicker
                    : assetStat.asset.symbol === 'USDT'
                      ? usdtTicker
                      : null
                }
                onClick={onClose}
                orderBy={OrderBy.VOLUME}
              />
            ))}
        {currency === 'JPY' && (
          <>
            <GlobalStableItem
              asset={daiAssetStat.asset}
              assetStat={daiAssetStat}
              ticker={daiTicker}
              onClick={onClose}
              orderBy={OrderBy.VOLUME}
            />
            <GlobalStableItem
              asset={stableAssetStats[0].asset}
              assetStat={stableAssetStats[0]}
              ticker={
                stableAssetStats[0].asset.symbol === 'USDC'
                  ? usdcTicker
                  : stableAssetStats[0].asset.symbol === 'USDT'
                    ? usdtTicker
                    : null
              }
              onClick={onClose}
              orderBy={OrderBy.VOLUME}
            />
          </>
        )}
        {/* 환율 티커 */}
        <GlobalForexItem
          ticker={
            currency === 'KRW'
              ? tickers.usdKrw
              : currency === 'JPY'
                ? tickers.usdJpy
                : tickers.eurUsd
          }
          onClick={onClose}
        />
      </div>
    </section>
  );
}
