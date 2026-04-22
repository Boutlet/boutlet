import { type LoaderFunctionArgs, redirect } from 'react-router';

import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import {
  type AssetStatsLoader,
  assetStatsLoaderSchema,
  type CryptoLoader,
  cryptoLoaderSchema,
} from '~/.server/schemas/markets';
import { findTickers } from '~/.server/services/exchanges/tickers.service';
import { assetWithBookmarks } from '~/.server/services/markets/asset-with-bookmarks.service';
import { Exchange } from '~/common/constants';
import {
  fetchCryptoAsset,
  fetchCryptoAssetsList,
} from '~/lib/warehouse/warehouse-markets';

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

export const cryptoPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'crypto');
  const { orderBy, keyword, networks, group, symbol } =
    validateSearchParams<CryptoLoader>(request, cryptoLoaderSchema);
  if (!orderBy) {
    return redirect('/data-hub/crypto?orderBy=volume');
  }
  const crypto = assetWithBookmarks({
    request,
    orderBy,
    limit: 60,
    keyword,
    networks,
    group,
  });
  const tickers = findTickers({
    exchanges: EXCHANGES,
    quotes: ['USD', 'KRW', 'JPY', 'USDT', 'USDC'],
    lastPriceMin: 0.0000001,
  });
  const itemDetails = symbol ? await fetchCryptoAsset(symbol) : null;
  if (symbol && !itemDetails) {
    return redirect('/data-hub/crypto?orderBy=volume');
  }
  return { t, crypto, tickers, details: itemDetails };
};

export const assetStatsLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { cursor, orderBy, limit, keyword, symbols, networks, group } =
      validateSearchParams<AssetStatsLoader>(request, assetStatsLoaderSchema);
    return fetchCryptoAssetsList({
      cursor,
      orderBy,
      limit: limit || DEFAULT_LIMIT,
      keyword,
      symbols,
      networks,
      group,
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const assetStatLoader = async ({ params }: LoaderFunctionArgs) => {
  try {
    const { symbol } = params;
    if (!symbol) throw new InvalidException('Crypto asset symbol is required');
    const result = await fetchCryptoAsset(symbol);
    if (!result) throw new NotFoundException('Crypto asset not found');
    return result;
  } catch (error) {
    return handleServerError(error);
  }
};
