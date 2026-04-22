import { OrderBy } from '~/common/constants';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

export const sortAssetStats = (items: CryptoAsset[], orderBy: OrderBy) => {
  switch (orderBy) {
    case OrderBy.MARKET_CAP: {
      return items.sort((a, b) => (b.marketCapUsd || 0) - (a.marketCapUsd || 0));
    }
    case OrderBy.PERFORMANCE: {
      return items.sort((a, b) => (b.performance1w || 0) - (a.performance1w || 0));
    }
    case OrderBy.GAINERS: {
      return items.sort((a, b) => (b.lastPriceChange || 0) - (a.lastPriceChange || 0));
    }
    case OrderBy.LOSERS: {
      return items.sort((a, b) => (a.lastPriceChange || 0) - (b.lastPriceChange || 0));
    }
    case OrderBy.TVL: {
      return items.sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0));
    }
    case OrderBy.ADDRESSES_ACTIVE: {
      return items.sort(
        (a, b) => (b.addressesActive24h || 0) - (a.addressesActive24h || 0),
      );
    }
    case OrderBy.ADDRESSES_NEW: {
      return items.sort((a, b) => (b.addressesNew24h || 0) - (a.addressesNew24h || 0));
    }
    case OrderBy.TXS_VOLUME: {
      return items.sort((a, b) => (b.txsVolumeUsd24h || 0) - (a.txsVolumeUsd24h || 0));
    }
    case OrderBy.TXS_COUNT: {
      return items.sort((a, b) => (b.txsCount24h || 0) - (a.txsCount24h || 0));
    }
    case OrderBy.VOLUME:
    default: {
      return items.sort(
        (a, b) => (b.volumeListingUsd24h || 0) - (a.volumeListingUsd24h || 0),
      );
    }
  }
};
