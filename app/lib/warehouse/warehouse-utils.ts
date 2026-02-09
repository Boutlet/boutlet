import { env } from '~/.server/lib/utils';

import type { FetchJsonErr } from '../fetch';

export const WAREHOUSE_API_URL = 'https://api.boutlet.app';

export const WAREHOUSE_API_KEY = env('WAREHOUSE_API_KEY');
export const WAREHOUSE_HEADERS = {
  'X-API-Key': WAREHOUSE_API_KEY,
};

export const handleWarehouseError = (errorResponse: FetchJsonErr<any>) => {
  throw new Error(
    `Warehouse API Error: ${errorResponse.error?.message || errorResponse.cause || 'Unknown error'}`,
  );
};
