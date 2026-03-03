import { OrderBy } from '~/common/constants';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

import CollectiblesSection from './collectibles-section';
import CollectionsSection from './collections-section';
import SearchingSkeleton from './searching-skeleton';

interface Props {
  trendingCollections: Collection[];
  trendingCollectibles: Collectible[];
  onClose: () => void;
  noSearch: boolean;
  isLoading: boolean;
  collections: Collection[];
  collectibles: Collectible[];
}

export default function GlobalCollectibles({
  trendingCollections,
  trendingCollectibles,
  onClose,
  noSearch,
  isLoading,
  collections,
  collectibles,
}: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="flex h-full w-full flex-col gap-2.5 p-4">
      {noSearch && !isLoading && (
        <>
          <CollectionsSection
            title={t.header.global.trendingCollections}
            collections={trendingCollections}
            onClose={onClose}
          />
          <CollectiblesSection
            title={t.header.global.trendingCollectibles}
            collectibles={trendingCollectibles}
            orderBy={OrderBy.TRENDING}
            onClose={onClose}
          />
        </>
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
        collections.length === 0 &&
        collectibles.length === 0 && (
          <p className="my-8 text-center text-sm text-muted-foreground">
            {t.header.global.noResults}
          </p>
        )}
    </div>
  );
}
