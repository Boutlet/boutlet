import type { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';

import { cryptoTickerCookie } from '../cookie.service';
import { searchAssetStats } from './asset-stats.service';

interface AssetWithBookmarksArgs {
  request: Request;
  orderBy: OrderBy;
  limit?: number;
  keyword?: string;
  networks?: Network[];
  group?: string;
}

export const assetWithBookmarks = async ({
  request,
  orderBy,
  limit = 40,
  keyword,
  networks,
  group,
}: AssetWithBookmarksArgs) => {
  const { cryptoTicker } = await cryptoTickerCookie(request);
  if (cryptoTicker.bookmarks && cryptoTicker.bookmarks.length > 0) {
    const [bookmarkAssetStats, assetStats] = await Promise.all([
      searchAssetStats({
        orderBy,
        limit: 20, // 북마크는 최대 20개까지만
        keyword,
        networks,
        group,
        symbols: cryptoTicker.bookmarks,
        withAsset: true,
      }),
      searchAssetStats({
        orderBy,
        limit,
        keyword,
        networks,
        group,
        banSymbols: cryptoTicker.bookmarks,
        withAsset: true,
      }),
    ]);
    return { bookmarkAssetStats, assetStats };
  }
  const assetStats = await searchAssetStats({
    orderBy,
    limit,
    keyword,
    networks,
    group,
    withAsset: true,
  });
  return {
    bookmarkAssetStats: {
      items: [],
    } as Awaited<ReturnType<typeof searchAssetStats>>,
    assetStats,
  };
};
