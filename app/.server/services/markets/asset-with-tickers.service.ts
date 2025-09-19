import { findTickers } from '../exchanges/tickers.service';
import { searchAssetStats } from './asset-stats.service';

export const searchAssetWithTickers = async (keyword: string) => {
  const assetStats = await searchAssetStats({
    keyword,
    limit: 20,
    withAsset: true,
  });
  if (assetStats.items.length === 0) {
    return {
      items: [],
    };
  }
  const tickers = await findTickers({
    bases: assetStats.items.map((item) => item.asset.symbol),
  });
  return {
    items: assetStats.items.map((item) => ({
      ...item,
      tickers: tickers.items.filter((ticker) => ticker.base === item.asset.symbol),
    })),
  };
};
