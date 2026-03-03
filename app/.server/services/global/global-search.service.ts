import { OrderBy } from '~/common/constants';
import {
  fetchCollectiblesList,
  fetchCollectionsList,
} from '~/lib/warehouse/warehouse-collectibles';
import { fetchCryptoAssetsList } from '~/lib/warehouse/warehouse-markets';

export const globalSearch = async (keyword: string) => {
  return {
    cryptoAssets: fetchCryptoAssetsList({
      keyword,
      limit: 24,
      orderBy: OrderBy.VOLUME,
    }),
    collections: fetchCollectionsList({ keyword, limit: 12, orderBy: OrderBy.TRENDING }),
    collectibles: fetchCollectiblesList({
      keyword,
      limit: 24,
      orderBy: OrderBy.TRENDING,
    }),
  };
};
