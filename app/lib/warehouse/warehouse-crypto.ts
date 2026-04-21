import type { OrderBy } from '~/common/constants';

import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type { CryptoAsset } from './types/markets/warehouse-crypto.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchCryptoListArgs {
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

export const fetchCryptoList = async ({
  orderBy,
  limit,
  cursor,
  symbols,
  banSymbols,
  group,
  banGroup,
  networks,
  keyword,
  withMiniChart24h,
}: FetchCryptoListArgs) => {
  const path = '/v1/markets/crypto';
  const query = formatQuery({
    orderBy,
    limit,
    cursor,
    symbols,
    banSymbols,
    group,
    banGroup,
    keyword,
    networks,
    withMiniChart24h,
  });
  const result = await safeFetch<WarehouseItemsData<CryptoAsset>, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}?${query}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};

export const fetchCrypto = async (symbol: string, withMiniChart24h?: boolean) => {
  const path = `/v1/markets/crypto/${symbol}`;
  const result = await safeFetch<CryptoAsset, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}${withMiniChart24h ? `?${formatQuery({ withMiniChart24h })}` : ''}`,
    {
      method: 'GET',
      headers: WAREHOUSE_HEADERS,
    },
  );
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};
