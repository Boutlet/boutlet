import { OrderBy } from '~/common/constants';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import CryptoSection from './crypto-section';
import SearchingSkeleton from './searching-skeleton';

interface Props {
  performanceCryptoAssets: CryptoAsset[];
  marketCapCryptoAssets: CryptoAsset[];
  gainersCryptoAssets: CryptoAsset[];
  losersCryptoAssets: CryptoAsset[];
  onClose: () => void;
  noSearch: boolean;
  isLoading: boolean;
  cryptoAssets: CryptoAsset[];
}

export default function GlobalMarkets({
  performanceCryptoAssets,
  marketCapCryptoAssets,
  gainersCryptoAssets,
  losersCryptoAssets,
  onClose,
  noSearch,
  isLoading,
  cryptoAssets,
}: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="flex h-full w-full flex-col gap-2.5 p-4">
      {noSearch && !isLoading && (
        <>
          <CryptoSection
            title={t.header.global.marketCap}
            cryptoAssets={marketCapCryptoAssets}
            orderBy={OrderBy.MARKET_CAP}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.performance}
            cryptoAssets={performanceCryptoAssets}
            orderBy={OrderBy.PERFORMANCE}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.gainers}
            cryptoAssets={gainersCryptoAssets}
            orderBy={OrderBy.GAINERS}
            onClose={onClose}
          />
          <CryptoSection
            title={t.header.global.losers}
            cryptoAssets={losersCryptoAssets}
            orderBy={OrderBy.LOSERS}
            onClose={onClose}
          />
        </>
      )}
      {!noSearch && cryptoAssets.length > 0 && (
        <CryptoSection
          title={t.header.global.crypto}
          cryptoAssets={cryptoAssets}
          orderBy={OrderBy.VOLUME}
          onClose={onClose}
        />
      )}
      {!noSearch && isLoading && <SearchingSkeleton />}
      {!noSearch && !isLoading && cryptoAssets.length === 0 && (
        <p className="my-8 text-center text-sm text-muted-foreground">
          {t.header.global.noResults}
        </p>
      )}
    </div>
  );
}
