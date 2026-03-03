import { OrderBy } from '~/common/constants';
import type { ClientTicker } from '~/common/types/client-data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import CollectiblesSection from './collectibles-section';
import CollectionsSection from './collections-section';
import CryptoSection from './crypto-section';
import SearchingSkeleton from './searching-skeleton';
import StableCryptoSection from './stable-crypto-section';

interface Props {
  volumeCryptoAssets: CryptoAsset[];
  stableCryptoAssets: CryptoAsset[];
  stableTickers: ClientTicker[];
  trendingCollections: Collection[];
  onClose: () => void;
  noSearch: boolean;
  isLoading: boolean;
  cryptoAssets: CryptoAsset[];
  collections: Collection[];
  collectibles: Collectible[];
}

export default function GlobalAll({
  volumeCryptoAssets,
  stableCryptoAssets,
  stableTickers,
  trendingCollections,
  onClose,
  noSearch,
  isLoading,
  cryptoAssets,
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
            cryptoAssets={volumeCryptoAssets}
            orderBy={OrderBy.VOLUME}
            onClose={onClose}
          />
          <StableCryptoSection
            stableCryptoAssets={stableCryptoAssets}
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
      {!noSearch && cryptoAssets.length > 0 && (
        <CryptoSection
          title={t.header.global.crypto}
          cryptoAssets={cryptoAssets}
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
        cryptoAssets.length === 0 &&
        collections.length === 0 &&
        collectibles.length === 0 && (
          <p className="my-8 text-center text-sm text-muted-foreground">
            {t.header.global.noResults}
          </p>
        )}
    </div>
  );
}
