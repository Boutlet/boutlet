import { type LoaderFunctionArgs, redirect } from 'react-router';

import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import type { CryptoJson } from '~/.server/locales/types';
import {
  type AssetStatsLoader,
  assetStatsLoaderSchema,
  type CryptoLoader,
  cryptoLoaderSchema,
} from '~/.server/schemas/markets';
import { findTickers } from '~/.server/services/exchanges/tickers.service';
import {
  findAssetStatById,
  searchAssetStats,
} from '~/.server/services/markets/asset-stats.service';
import { assetWithBookmarks } from '~/.server/services/markets/asset-with-bookmarks.service';
import { Exchange } from '~/common/constants';

const DEFAULT_LIMIT = 40;
const EXCHANGES = [
  Exchange.COINBASE,
  Exchange.BINANCE,
  Exchange.UPBIT,
  Exchange.BITHUMB,
  Exchange.KRAKEN,
  Exchange.OKX,
  Exchange.BITBANK,
];

export const cryptoLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<CryptoJson>(request, 'crypto');
  const { orderBy, keyword, networks, group, details } =
    validateSearchParams<CryptoLoader>(request, cryptoLoaderSchema);
  if (!orderBy) {
    return redirect('/markets/crypto?orderBy=volume');
  }
  const crypto = assetWithBookmarks({
    request,
    orderBy,
    limit: DEFAULT_LIMIT,
    keyword,
    networks,
    group,
  });
  const tickers = findTickers({
    exchanges: EXCHANGES,
    quotes: ['USD', 'KRW', 'JPY', 'USDT', 'USDC'],
    lastPriceMin: 0.0000001,
  });
  const itemDetails = details ? await findAssetStatById(details, true) : null;
  if (details && !itemDetails) {
    return redirect('/markets/crypto?orderBy=volume');
  }
  return { t, crypto, tickers, details: itemDetails };
};

export const assetStatsLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { cursor, orderBy, limit, keyword, symbols, networks, group } =
      validateSearchParams<AssetStatsLoader>(request, assetStatsLoaderSchema);
    return searchAssetStats({
      cursor,
      orderBy,
      limit: limit || DEFAULT_LIMIT,
      keyword,
      symbols,
      networks,
      group,
      withAsset: true,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const assetStatLoader = async ({ params }: LoaderFunctionArgs) => {
  try {
    const { id } = params;
    if (!id) throw new InvalidException('Asset stat ID is required');
    const result = await findAssetStatById(id, true);
    if (!result) throw new NotFoundException('Asset stat not found');
    return result;
  } catch (error) {
    return handleServerError(error);
  }
};
