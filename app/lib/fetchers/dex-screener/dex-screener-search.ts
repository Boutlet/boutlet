import { fetchJson, formatQuery } from '~/lib/utils';

import type {
  DexScreenerPair,
  DexScreenerSearchResult,
} from './types/dex-screener-search';

// https://docs.dexscreener.com/api/reference#get-latest-dex-search
export const fetchDexSearch = async (q: string) => {
  const query = formatQuery({
    q,
  });
  const url = `https://api.dexscreener.com/latest/dex/search?${query}`;

  const response = await fetchJson<DexScreenerSearchResult>(url, {
    method: 'GET',
  });

  return response.pairs;
};

// https://docs.dexscreener.com/api/reference#get-token-pairs-v1-chainid-tokenaddress
export const fetchDexTokenPairs = async (chainId: string, tokenAddress: string) => {
  const url = `https://api.dexscreener.com/token-pairs/v1/${chainId}/${tokenAddress}`;

  const response = await fetchJson<DexScreenerPair[]>(url, {
    method: 'GET',
  });

  return response;
};
