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
}

export async function cryptoListApi(args: CryptoListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<ItemsData<CryptoAsset>, HandledError>(
    `/api/data-hub/crypto?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}

export async function cryptoBySymbolApi(symbol: string) {
  const response = await safeFetch<CryptoAsset, HandledError>(
    `/api/data-hub/crypto/${symbol}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
