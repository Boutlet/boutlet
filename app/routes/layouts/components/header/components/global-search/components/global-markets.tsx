import { OrderBy } from '~/common/constants';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

import CryptoSection from './crypto-section';
import SearchingSkeleton from './searching-skeleton';

interface Props {
  performanceAssetStats: ClientAssetStat[];
  marketCapAssetStats: ClientAssetStat[];
  gainersAssetStats: ClientAssetStat[];
  losersAssetStats: ClientAssetStat[];
  onClose: () => void;
  noSearch: boolean;
  isLoading: boolean;
  assetStats: ClientAssetStat[];
}

export default function GlobalMarkets({
  performanceAssetStats,
  marketCapAssetStats,
  gainersAssetStats,
  losersAssetStats,
  onClose,
  noSearch,
  isLoading,
  assetStats,
}: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="flex h-full w-full flex-col gap-2.5 p-4">
      {noSearch && !isLoading && (
        <>
          <CryptoSection
            title={t.header.global.marketCap}
            assetStats={marketCapAssetStats}
            orderBy={OrderBy.MARKET_CAP}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.performance}
            assetStats={performanceAssetStats}
            orderBy={OrderBy.PERFORMANCE}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.gainers}
            assetStats={gainersAssetStats}
            orderBy={OrderBy.GAINERS}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.losers}
            assetStats={losersAssetStats}
            orderBy={OrderBy.LOSERS}
            onClose={onClose}
          />
        </>
      )}
      {!noSearch && assetStats.length > 0 && (
        <CryptoSection
          title={t.header.global.crypto}
          assetStats={assetStats}
          orderBy={OrderBy.VOLUME}
          onClose={onClose}
        />
      )}
      {!noSearch && isLoading && <SearchingSkeleton />}
      {!noSearch && !isLoading && assetStats.length === 0 && (
        <p className="my-8 text-center text-sm text-muted-foreground">
          {t.header.global.noResults}
        </p>
      )}
    </div>
  );
}
