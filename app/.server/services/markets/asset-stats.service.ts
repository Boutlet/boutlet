import type { ObjectId } from 'mongoose';

import AssetModel from '~/.server/db/mongoose/models/asset';
import AssetStatModel, { type AssetStat } from '~/.server/db/mongoose/models/asset-stat';
import { MeiliIndex, search } from '~/.server/lib/meilisearch';
import { AssetCategory, DataSource, OrderBy } from '~/common/constants';
import { Network } from '~/common/network';
import type { Lean } from '~/common/types';

interface SearchAssetsArgs {
  dataSource?: DataSource;
  orderBy?: OrderBy;
  limit?: number;
  keyword?: string;
  networks?: Network[];
  group?: string;
  banGroup?: string;
  symbols?: string[];
  banSymbols?: string[];
  visibility?: boolean;
  select?: string[];
  cursor?: string | null;
  withAsset?: boolean;
}

export const searchAssetStats = async ({
  dataSource = DataSource.TRADING_VIEW,
  orderBy,
  limit,
  keyword,
  networks,
  group,
  banGroup,
  symbols,
  banSymbols,
  visibility = true,
  select,
  cursor,
  withAsset,
}: SearchAssetsArgs) => {
  const sort = (() => {
    switch (orderBy) {
      case OrderBy.VOLUME:
        return ['volumeListingUsd24h:desc', 'id:asc'];
      case OrderBy.MARKET_CAP:
        return ['marketCapUsd:desc', 'id:asc'];
      case OrderBy.PERFORMANCE:
        return ['performance1w:desc', 'id:asc'];
      case OrderBy.GAINERS:
        return ['lastPriceChangePercent:desc', 'id:asc'];
      case OrderBy.LOSERS:
        return ['lastPriceChangePercent:asc', 'id:asc'];
      case OrderBy.TVL:
        return ['tvlUsd:desc', 'id:asc'];
      case OrderBy.ADDRESSES_ACTIVE:
        return ['addressesActive24h:desc', 'id:asc'];
      case OrderBy.ADDRESSES_NEW:
        return ['addressesNew24h:desc', 'id:asc'];
      case OrderBy.TXS_COUNT:
        return ['txsCount24h:desc', 'id:asc'];
      case OrderBy.TXS_VOLUME:
        return ['txsVolumeUsd24h:desc', 'id:asc'];
      default:
        return ['id:asc'];
    }
  })();

  const filter = (() => {
    const filters: string[] = [];
    // switch (orderBy) {
    // }
    if (networks && networks.length > 0) {
      if (networks.includes(Network.POLYGON)) networks.push(Network.POLYGON_ZK);
      if (networks.includes(Network.AVALANCHE)) networks.push(Network.AVALANCHE_C);
      filters.push(`networks IN [${networks.map((n) => `"${n}"`).join(', ')}]`);
    }
    if (group) {
      switch (group) {
        case AssetCategory.STABLECOIN:
          filters.push('categories = "stablecoin"');
          break;
        case AssetCategory.AI:
          filters.push('categories = "ai"');
          break;
        case 'defi-dex':
          filters.push(
            'categories = "dao" OR categories = "defi" OR categories = "decentralized-exchange"',
          );
          break;
        case AssetCategory.GAMING:
          filters.push('categories = "gaming" OR categories = "metaverse"');
          break;
        case 'creative':
          filters.push(
            'categories = "video" OR categories = "music" OR categories = "sports" OR categories = "collectible"',
          );
          break;
        case AssetCategory.MEME:
          filters.push('categories = "meme"');
          break;
      }
    }
    if (banGroup) {
      switch (banGroup) {
        case AssetCategory.STABLECOIN:
          filters.push('NOT categories = "stablecoin"');
          break;
        case AssetCategory.AI:
          filters.push('NOT categories = "ai"');
          break;
        case 'defi-dex':
          filters.push(
            'NOT categories = "dao" AND NOT categories = "defi" AND NOT categories = "decentralized-exchange"',
          );
          break;
        case AssetCategory.GAMING:
          filters.push('NOT categories = "gaming" AND NOT categories = "metaverse"');
          break;
        case 'creative':
          filters.push(
            'NOT categories = "video" AND NOT categories = "music" AND NOT categories = "sports" AND NOT categories = "collectible"',
          );
          break;
        case AssetCategory.MEME:
          filters.push('NOT categories = "meme"');
          break;
      }
    }
    if (symbols && symbols.length > 0) {
      filters.push(`symbol IN [${symbols.map((s) => `"${s}"`).join(', ')}]`);
    }
    if (banSymbols && banSymbols.length > 0) {
      filters.push(`NOT symbol IN [${banSymbols.map((s) => `"${s}"`).join(', ')}]`);
    }
    if (visibility) {
      filters.push('visibility = true');
    }
    return filters;
  })();

  const attributesToRetrieve = (() => {
    switch (orderBy) {
      case OrderBy.VOLUME:
        return [
          '_id',
          'id',
          'symbol',
          'volumeListingUsd24h',
          'networks',
          'categories',
          'tags',
        ];
      case OrderBy.MARKET_CAP:
        return ['_id', 'id', 'symbol', 'marketCapUsd', 'networks', 'categories', 'tags'];
      case OrderBy.PERFORMANCE:
        return ['_id', 'id', 'symbol', 'performance1w', 'networks', 'categories', 'tags'];
      case OrderBy.GAINERS:
        return [
          '_id',
          'id',
          'symbol',
          'lastPriceChangePercent',
          'networks',
          'categories',
          'tags',
        ];
      case OrderBy.LOSERS:
        return [
          '_id',
          'id',
          'symbol',
          'lastPriceChangePercent',
          'networks',
          'categories',
          'tags',
        ];
      case OrderBy.TVL:
        return ['_id', 'id', 'symbol', 'tvlUsd', 'networks', 'categories', 'tags'];
      case OrderBy.ADDRESSES_ACTIVE:
        return [
          '_id',
          'id',
          'symbol',
          'addressesActive24h',
          'networks',
          'categories',
          'tags',
        ];
      case OrderBy.ADDRESSES_NEW:
        return [
          '_id',
          'id',
          'symbol',
          'addressesNew24h',
          'networks',
          'categories',
          'tags',
        ];
      case OrderBy.TXS_COUNT:
        return ['_id', 'id', 'symbol', 'txsCount24h', 'networks', 'categories', 'tags'];
      case OrderBy.TXS_VOLUME:
        return [
          '_id',
          'id',
          'symbol',
          'txsVolumeUsd24h',
          'networks',
          'categories',
          'tags',
        ];
      default:
        return ['_id', 'id', 'symbol', 'networks', 'categories', 'tags'];
    }
  })();

  const searchResult = await search(MeiliIndex.ASSETS, {
    query: keyword,
    sort,
    filter,
    limit,
    cursor,
    attributesToRetrieve,
  });

  const mongoSort = (() => {
    switch (orderBy) {
      case OrderBy.VOLUME:
        return { volumeListingUsd24h: -1, dataSource: -1, asset: 1 };
      case OrderBy.MARKET_CAP:
        return { marketCapUsd: -1, dataSource: -1, asset: 1 };
      case OrderBy.PERFORMANCE:
        return { performance1w: -1, dataSource: -1, asset: 1 };
      case OrderBy.GAINERS:
        return { lastPriceChangePercent: -1, dataSource: -1, asset: 1 };
      case OrderBy.LOSERS:
        return { lastPriceChangePercent: 1, dataSource: -1, asset: 1 };
      case OrderBy.TVL:
        return { tvlUsd: -1, dataSource: -1, asset: 1 };
      case OrderBy.ADDRESSES_ACTIVE:
        return { addressesActive24h: -1, dataSource: -1, asset: 1 };
      case OrderBy.ADDRESSES_NEW:
        return { addressesNew24h: -1, dataSource: -1, asset: 1 };
      case OrderBy.TXS_COUNT:
        return { txsCount24h: -1, dataSource: -1, asset: 1 };
      case OrderBy.TXS_VOLUME:
        return { txsVolumeUsd24h: -1, dataSource: -1, asset: 1 };
      default:
        return { _id: 1 };
    }
  })();

  const result =
    select && select.length > 0
      ? await AssetStatModel()
          .find({
            dataSource,
            asset: { $in: searchResult.items.map((item) => item._id) },
          })
          .select(select.join(' '))
          .sort(mongoSort as any)
          .lean<Lean<AssetStat[]>>()
      : await AssetStatModel()
          .find({
            dataSource,
            asset: { $in: searchResult.items.map((item) => item._id) },
          })
          .sort(mongoSort as any)
          .lean<Lean<AssetStat[]>>();
  if (withAsset) {
    await AssetModel().populate(result, {
      path: 'asset',
      model: AssetModel(),
      options: { lean: true },
    });
  }

  return {
    items: result,
    cursor: searchResult.cursor,
  };
};

interface FindAssetStatsArgs {
  slugs?: string[];
  symbols?: string[];
  withAsset?: boolean;
  dataSource?: DataSource;
}

export const findAssetStats = async ({
  slugs,
  symbols,
  withAsset,
  dataSource = DataSource.TRADING_VIEW,
}: FindAssetStatsArgs) => {
  const assets = await AssetModel()
    .find({
      ...(slugs && slugs.length > 0 && { slug: { $in: slugs } }),
      ...(symbols && symbols.length > 0 && { symbol: { $in: symbols } }),
    })
    .lean<Lean<AssetStat[]>>();
  const result = await AssetStatModel()
    .find({
      asset: { $in: assets.map((a) => a._id) },
      dataSource,
    })
    .lean<Lean<AssetStat[]>>();
  if (withAsset) {
    await AssetModel().populate(result, {
      path: 'asset',
      model: AssetModel(),
      options: { lean: true },
    });
  }
  return {
    items: result,
  };
};

export const findAssetStatById = async (_id: string | ObjectId, withAsset = false) => {
  const assetStat = await AssetStatModel()
    .findOne({
      _id,
    })
    .lean<Lean<AssetStat>>();
  if (withAsset) {
    await AssetModel().populate(assetStat, {
      path: 'asset',
      model: AssetModel(),
      options: { lean: true },
    });
  }
  return assetStat;
};
