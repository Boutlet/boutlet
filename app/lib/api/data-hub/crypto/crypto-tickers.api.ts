import type { HandledError } from '~/common/types/common.types';
import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface CryptoTickersArgs {
  assetSlug?: string;
  limit?: number;
  exchanges?: string[];
  markets?: string[];
  type?: string;
  pairs?: string[];
  bases?: string[];
  quotes?: string[];
}

export async function cryptoTickersApi(args: CryptoTickersArgs, signal?: AbortSignal) {
  const query = formatQuery(args);
  const response = await safeFetch<{ items: CryptoTicker[] }, HandledError>(
    `/api/data-hub/crypto/tickers?${query}`,
    {
      method: 'GET',
      signal,
      credentials: 'include',
    },
  );
  return response;
}
