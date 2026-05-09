import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type { WarehouseTicker } from './types/markets/warehouse-tickers.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchTickersListArgs {
  limit?: number;
  cursor?: string;
  exchanges?: string[];
  markets?: string[];
  type?: 'spot' | 'futures';
  pairs?: string[];
  bases?: string[];
  quotes?: string[];
}

export const fetchTickersList = async ({
  exchanges,
  markets,
  type,
  pairs,
  bases,
  quotes,
}: FetchTickersListArgs) => {
  const path = '/v1/markets/tickers';
  const query = formatQuery({
    exchanges,
    markets,
    type,
    pairs,
    bases,
    quotes,
  });
  const result = await safeFetch<WarehouseItemsData<WarehouseTicker>, WarehouseError>(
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
