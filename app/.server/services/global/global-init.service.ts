import { Exchange, OrderBy } from '~/common/constants';

import { searchCollectibles } from '../collectibles/collectibles.service';
import { searchCollections } from '../collectibles/collections.service';
import { findTickers } from '../exchanges/tickers.service';
import { findAssetStats, searchAssetStats } from '../markets/asset-stats.service';

// TODO: 캐싱
export const getGlobalInitData = () => {
  const volumeAssetStats = searchAssetStats({
    orderBy: OrderBy.VOLUME,
    banGroup: 'stablecoin',
    limit: 6,
    withAsset: true,
  });
  const stableAssetStats = findAssetStats({
    symbols: ['USDC', 'USDT', 'DAI', 'EURC'],
    withAsset: true,
  });
  const stableTickers = findTickers({
    exchanges: [Exchange.COINBASE, Exchange.BINANCE, Exchange.UPBIT, Exchange.FX_IDC],
    pairs: [
      'USDC-USDT',
      'USDT-USD',
      'USDT-USDC',
      'EURC-USDC',
      'USDC-KRW',
      'USDT-KRW',
      'EUR-USD',
      'USD-KRW',
      'USD-JPY',
      'DAI-JPY',
    ],
  });
  const performanceAssetStats = searchAssetStats({
    orderBy: OrderBy.PERFORMANCE,
    limit: 6,
    withAsset: true,
  });
  const marketCapAssetStats = searchAssetStats({
    orderBy: OrderBy.MARKET_CAP,
    banGroup: 'stablecoin',
    limit: 6,
    withAsset: true,
  });
  const gainersAssetStats = searchAssetStats({
    orderBy: OrderBy.GAINERS,
    limit: 6,
    withAsset: true,
  });
  const losersAssetStats = searchAssetStats({
    orderBy: OrderBy.LOSERS,
    limit: 6,
    withAsset: true,
  });
  const trendingCollections = searchCollections({
    orderBy: OrderBy.TRENDING,
    limit: 4,
  });
  const trendingCollectibles = searchCollectibles({
    orderBy: OrderBy.TRENDING,
    limit: 8,
  });
  return {
    volumeAssetStats,
    stableAssetStats,
    stableTickers,
    performanceAssetStats,
    marketCapAssetStats,
    gainersAssetStats,
    losersAssetStats,
    trendingCollections,
    trendingCollectibles,
  };
};
