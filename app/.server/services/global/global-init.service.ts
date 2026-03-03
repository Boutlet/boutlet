import { Exchange, OrderBy } from '~/common/constants';
import {
  fetchCollectiblesList,
  fetchCollectionsList,
} from '~/lib/warehouse/warehouse-collectibles';
import { fetchCryptoAssetsList } from '~/lib/warehouse/warehouse-markets';

import { findTickers } from '../exchanges/tickers.service';

// TODO: 캐싱
export const getGlobalInitData = () => {
  const volumeCryptoAssets = fetchCryptoAssetsList({
    orderBy: OrderBy.VOLUME,
    banGroup: 'stablecoin',
    limit: 6,
  });
  const stableCryptoAssets = fetchCryptoAssetsList({
    symbols: ['USDC', 'USDT', 'DAI', 'EURC'],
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
  const performanceCryptoAssets = fetchCryptoAssetsList({
    orderBy: OrderBy.PERFORMANCE,
    limit: 6,
  });
  const marketCapCryptoAssets = fetchCryptoAssetsList({
    orderBy: OrderBy.MARKET_CAP,
    banGroup: 'stablecoin',
    limit: 6,
  });
  const gainersCryptoAssets = fetchCryptoAssetsList({
    orderBy: OrderBy.GAINERS,
    limit: 6,
  });
  const losersCryptoAssets = fetchCryptoAssetsList({
    orderBy: OrderBy.LOSERS,
    limit: 6,
  });
  const trendingCollections = fetchCollectionsList({
    orderBy: OrderBy.TRENDING,
    limit: 4,
  });
  const trendingCollectibles = fetchCollectiblesList({
    orderBy: OrderBy.TRENDING,
    limit: 8,
  });
  return {
    volumeCryptoAssets,
    stableCryptoAssets,
    stableTickers,
    performanceCryptoAssets,
    marketCapCryptoAssets,
    gainersCryptoAssets,
    losersCryptoAssets,
    trendingCollections,
    trendingCollectibles,
  };
};
