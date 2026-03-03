import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AssetType } from '~/common/constants';
import { fetchDexTokenPairs } from '~/lib/fetchers/dex-screener/dex-screener-search';
import type { DexScreenerSearchResult } from '~/lib/fetchers/dex-screener/types/dex-screener-search';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

import { dexQuoteTokenInfo, dexTokenInfo } from './dex-token-address';

const chainIds: string[] = ['ethereum', 'base', 'arbitrum', 'polygon', 'solana'];
const dexIds: string[] = ['uniswap', 'raydium', 'orca'];
const quotes = {
  USDT: dexQuoteTokenInfo['USDT'],
  USDC: dexQuoteTokenInfo['USDC'],
  // WETH: dexQuoteTokenInfo['WETH'],
  // SOL: dexQuoteTokenInfo['SOL'],
};
const stableCoins = ['USDT', 'USDC', 'USD1', 'USDe', 'PYUSD', 'EURC', 'EURI'];

export default function useDexScreener(crypto?: CryptoAsset) {
  const [isInitialized, setIsInitialized] = useState(false);
  const [pairs, setPairs] = useState<DexScreenerSearchResult['pairs']>([]);
  const isFetching = useRef(false);
  const fetchData = useCallback(async (cryptoAsset: CryptoAsset) => {
    const promises: Promise<DexScreenerSearchResult['pairs']>[] = [];
    const tokenInfo = dexTokenInfo[cryptoAsset.asset.symbol];
    if (tokenInfo) {
      promises.push(
        ...tokenInfo.map(({ chainId, address }) => fetchDexTokenPairs(chainId, address)),
      );
    }
    if (cryptoAsset.asset.contracts) {
      for (const contract of cryptoAsset.asset.contracts) {
        const network = contract.network.toLowerCase();
        if (chainIds.includes(network)) {
          promises.push(fetchDexTokenPairs(network, contract.address));
        }
      }
    }
    const results = await Promise.all(promises);
    return results.flat();
  }, []);
  useEffect(() => {
    if (!crypto) return;
    if (isFetching.current) return;
    setIsInitialized(false);
    isFetching.current = true;
    fetchData(crypto)
      .then((data) => {
        if (data) {
          setPairs(data);
        }
        setIsInitialized(true);
        isFetching.current = false;
      })
      .catch((error) => {
        console.error(error);
        setIsInitialized(true);
        isFetching.current = false;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crypto]);

  const filteredPairs = useMemo(() => {
    return pairs
      .filter((pair) => {
        if (
          !chainIds.includes(pair.chainId.toLowerCase()) ||
          !dexIds.includes(pair.dexId.toLowerCase())
        ) {
          return false;
        }
        if (crypto?.asset.types?.includes(AssetType.STABLE)) {
          return (
            stableCoins.includes(pair.baseToken.symbol) &&
            stableCoins.includes(pair.quoteToken.symbol)
          );
        }
        if (quotes[pair.quoteToken.symbol]) {
          return quotes[pair.quoteToken.symbol].find(
            (q) =>
              q.chainId === pair.chainId.toLowerCase() &&
              q.address.toLowerCase() === pair.quoteToken.address.toLowerCase(),
          );
        }
        return false;
      })
      .sort((a, b) => (b.volume?.h24 ?? 0) - (a.volume?.h24 ?? 0));
  }, [crypto, pairs]);

  return {
    isInitialized,
    pairs: filteredPairs,
  };
}
