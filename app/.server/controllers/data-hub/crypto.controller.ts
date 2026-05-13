import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import { type CryptoLoader, cryptoLoaderSchema } from '~/.server/schemas/markets';
import { cryptoWithBookmarks } from '~/.server/services/markets/asset-with-bookmarks.service';
import { availableCryptoResearchAssets } from '~/.server/services/markets/crypto-research.service';
import { Exchange } from '~/common/constants';
import { fetchCrypto } from '~/lib/warehouse/warehouse-crypto';
import { fetchTickersList } from '~/lib/warehouse/warehouse-tickers';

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
  const crypto = cryptoWithBookmarks({
    request,
    orderBy,
    limit: 60,
    keyword,
    networks,
    group,
  });
  const tickers = fetchTickersList({
    exchanges: EXCHANGES,
    type: 'spot',
    quotes: ['USD', 'KRW', 'JPY', 'USDT', 'USDC'],
  });
  const [cryptoDetails, availableResearchAssets] = await Promise.all([
    symbol ? fetchCrypto(symbol) : null,
    availableCryptoResearchAssets(),
  ]);
  if (symbol && !cryptoDetails) {
    return redirect('/data-hub/crypto?orderBy=volume');
  }
  return { t, crypto, tickers, details: cryptoDetails, availableResearchAssets };
};
