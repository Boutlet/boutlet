import { OrderBy } from '~/common/constants';

import { searchCollectibles } from '../collectibles/collectibles.service';
import { searchCollections } from '../collectibles/collections.service';
import { searchAssetStats } from '../markets/asset-stats.service';

export const globalSearch = async (keyword: string) => {
  return {
    assetStats: searchAssetStats({
      keyword,
      limit: 24,
      orderBy: OrderBy.VOLUME,
      withAsset: true,
    }),
    collections: searchCollections({ keyword, limit: 12, orderBy: OrderBy.TRENDING }),
    collectibles: searchCollectibles({ keyword, limit: 24, orderBy: OrderBy.TRENDING }),
  };
};
