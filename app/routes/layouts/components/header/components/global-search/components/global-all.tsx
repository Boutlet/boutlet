import { OrderBy } from '~/common/constants';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ClientCollection } from '~/routes/pages/collectibles/types/collections';
import type { ClientCollectible } from '~/routes/pages/collectibles/types/discover';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';

import CollectiblesSection from './collectibles-section';
import CollectionsSection from './collections-section';
import CryptoSection from './crypto-section';
import SearchingSkeleton from './searching-skeleton';
import StableCryptoSection from './stable-crypto-section';

interface Props {
  volumeAssetStats: ClientAssetStat[];
  stableAssetStats: ClientAssetStat[];
  stableTickers: ClientTicker[];
  trendingCollections: ClientCollection[];
  onClose: () => void;
  noSearch: boolean;
  isLoading: boolean;
  assetStats: ClientAssetStat[];
  collections: ClientCollection[];
  collectibles: ClientCollectible[];
}

export default function GlobalAll({
  volumeAssetStats,
  stableAssetStats,
  stableTickers,
  trendingCollections,
  onClose,
  noSearch,
  isLoading,
  assetStats,
  collections,
  collectibles,
}: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="flex h-full w-full flex-col gap-2.5 p-4">
      {noSearch && !isLoading && (
        <>
          <CryptoSection
            title={t.header.global.topCrypto}
            assetStats={volumeAssetStats}
            orderBy={OrderBy.VOLUME}
            onClose={onClose}
          />
          <StableCryptoSection
            stableAssetStats={stableAssetStats}
            stableTickers={stableTickers}
            onClose={onClose}
          />
          <CollectionsSection
            title={t.header.global.trendingCollections}
            collections={trendingCollections}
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
      {!noSearch && collections.length > 0 && (
        <CollectionsSection
          title={t.header.global.collections}
          collections={collections}
          onClose={onClose}
        />
      )}
      {!noSearch && collectibles.length > 0 && (
        <CollectiblesSection
          title={t.header.global.nfts}
          collectibles={collectibles}
          orderBy={OrderBy.TRENDING}
          onClose={onClose}
        />
      )}
      {!noSearch && isLoading && <SearchingSkeleton />}
      {!noSearch &&
        !isLoading &&
        assetStats.length === 0 &&
        collections.length === 0 &&
        collectibles.length === 0 && (
          <p className="my-8 text-center text-sm text-muted-foreground">
            {t.header.global.noResults}
          </p>
        )}
    </div>
  );
}
