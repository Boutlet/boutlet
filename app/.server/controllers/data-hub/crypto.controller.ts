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
  // 구 ?symbol= 딥링크 → /markets/crypto/:symbol
  if (symbol) {
    return redirect(`/markets/crypto/${encodeURIComponent(symbol)}`);
  }
  if (!orderBy) {
    return redirect('/markets/crypto?orderBy=market-cap');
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
  const availableResearchAssets = await availableCryptoResearchAssets();
  return {
    t,
    crypto,
    tickers,
    availableResearchAssets,
    listQueryKey: { orderBy, keyword, networks, group },
  };
};

export const cryptoDetailsPageLoader = async ({
  request,
  params,
}: LoaderFunctionArgs) => {
  const t = await localize(request, 'crypto');
  const symbol = params.symbol;
  if (!symbol) {
    return redirect('/markets/crypto?orderBy=market-cap');
  }
  const [crypto, availableResearchAssets] = await Promise.all([
    fetchCrypto(symbol),
    availableCryptoResearchAssets(),
  ]);
  if (!crypto) {
    return redirect('/markets/crypto?orderBy=market-cap');
  }
  const tickers = fetchTickersList({
    exchanges: EXCHANGES,
    type: 'spot',
    quotes: ['USD', 'KRW', 'JPY', 'USDT', 'USDC'],
  });
  return { t, crypto, tickers, availableResearchAssets };
};
