import type { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { fetchCryptoList } from '~/lib/warehouse/warehouse-crypto';
import { fetchCryptoAssetsList } from '~/lib/warehouse/warehouse-markets';

import { cryptoTickerCookie } from '../cookies/cookie.service';

interface AssetWithBookmarksArgs {
  request: Request;
  orderBy: OrderBy;
  limit?: number;
  keyword?: string;
  networks?: Network[];
  group?: string;
}

// ? Deprecated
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
      fetchCryptoAssetsList({
        orderBy,
        limit: 20, // 북마크는 최대 20개까지만
        keyword,
        networks,
        group,
        symbols: cryptoTicker.bookmarks,
      }),
      fetchCryptoAssetsList({
        orderBy,
        limit,
        keyword,
        networks,
        group,
        banSymbols: cryptoTicker.bookmarks,
      }),
    ]);
    return { bookmarkAssetStats, assetStats };
  }
  const assetStats = await fetchCryptoAssetsList({
    orderBy,
    limit,
    keyword,
    networks,
    group,
  });
  return {
    bookmarkAssetStats: {
      items: [],
    } as Awaited<ReturnType<typeof fetchCryptoAssetsList>>,
    assetStats,
  };
};

export const cryptoWithBookmarks = async ({
  request,
  orderBy,
  limit = 40,
  keyword,
  networks,
  group,
}: AssetWithBookmarksArgs) => {
  const { cryptoTicker } = await cryptoTickerCookie(request);
  if (cryptoTicker.bookmarks && cryptoTicker.bookmarks.length > 0) {
    const [bookmarkCryptoList, cryptoList] = await Promise.all([
      fetchCryptoList({
        orderBy,
        limit: 20, // 북마크는 최대 20개까지만
        keyword,
        networks,
        group,
        symbols: cryptoTicker.bookmarks,
        banSymbols: ['RON', 'NES'],
      }),
      fetchCryptoList({
        orderBy,
        limit,
        keyword,
        networks,
        group,
        banSymbols: [...cryptoTicker.bookmarks, 'RON', 'NES'],
      }),
    ]);
    return { bookmarkCryptoList, cryptoList };
  }
  const cryptoList = await fetchCryptoList({
    orderBy,
    limit,
    keyword,
    networks,
    group,
    banSymbols: ['RON', 'NES'],
  });
  return {
    bookmarkCryptoList: {
      items: [],
    } as Awaited<ReturnType<typeof fetchCryptoList>>,
    cryptoList,
  };
};
