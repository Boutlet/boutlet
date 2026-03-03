import { OrderBy } from '~/common/constants';
import {
  fetchCollectiblesList,
  fetchCollectionsList,
} from '~/lib/warehouse/warehouse-collectibles';

import { searchAssetStats } from '../markets/asset-stats.service';

export const globalSearch = async (keyword: string) => {
  return {
    assetStats: searchAssetStats({
      keyword,
      limit: 24,
      orderBy: OrderBy.VOLUME,
      withAsset: true,
    }),
    collections: fetchCollectionsList({ keyword, limit: 12, orderBy: OrderBy.TRENDING }),
    collectibles: fetchCollectiblesList({
      keyword,
      limit: 24,
      orderBy: OrderBy.TRENDING,
    }),
  };
};
