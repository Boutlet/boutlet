import type { OrderBy } from '~/common/constants';
import type { HandledError, ItemsData } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

interface CryptoListArgs {
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string;
  symbols?: string[];
  banSymbols?: string[];
  group?: string;
  banGroup?: string;
  networks?: string[];
  keyword?: string;
  withMiniChart24h?: boolean;
  compact?: boolean;
}

export async function cryptoListApi(args: CryptoListArgs, signal?: AbortSignal) {
  const query = formatQuery(args);
  const response = await safeFetch<ItemsData<CryptoAsset>, HandledError>(
    `/api/data-hub/crypto?${query}`,
    {
      method: 'GET',
      signal,
      credentials: 'include',
    },
  );
  return response;
}

export async function cryptoBySymbolApi(
  symbol: string,
  options: { withMiniChart24h?: boolean; assetSlug?: string } = {},
  signal?: AbortSignal,
) {
  const query = formatQuery(options);
  const response = await safeFetch<CryptoAsset, HandledError>(
    `/api/data-hub/crypto/${encodeURIComponent(symbol)}${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      signal,
      credentials: 'include',
    },
  );
  return response;
}
