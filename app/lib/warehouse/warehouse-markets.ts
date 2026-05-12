import type { OrderBy } from '~/common/constants';

import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type { CryptoAsset_ } from './types/markets/warehouse-assets.type';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchCryptoAssetsListArgs {
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string;
  symbols?: string[];
  banSymbols?: string[];
  group?: string;
  banGroup?: string;
  networks?: string[];
  keyword?: string;
}

export const fetchCryptoAssetsList = async ({
  orderBy,
  limit,
  cursor,
  symbols,
  banSymbols,
  group,
  banGroup,
  networks,
  keyword,
}: FetchCryptoAssetsListArgs) => {
  const path = '/v1/markets/assets';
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
  });
  const result = await safeFetch<WarehouseItemsData<CryptoAsset_>, WarehouseError>(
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

export const fetchCryptoAsset = async (symbol: string) => {
  const path = `/v1/markets/assets/${symbol}`;
  const result = await safeFetch<CryptoAsset_, WarehouseError>(
    `${WAREHOUSE_API_URL}${path}`,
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
