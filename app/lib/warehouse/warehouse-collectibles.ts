import type { OrderBy, Timeframe } from '~/common/constants';

import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type { Collectible } from './types/collectibles/warehouse-collectibles.types';
import type {
  Collection,
  CollectionActivity,
} from './types/collectibles/warehouse-collections.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchCollectionsListArgs {
  timeframe?: Timeframe;
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string;
  keyword?: string;
  ids?: string[];
  networks?: string[];
  categories?: string[];
}

export const fetchCollectionsList = async ({
  timeframe,
  orderBy,
  limit,
  cursor,
  keyword,
  ids,
  networks,
  categories,
}: FetchCollectionsListArgs) => {
  const path = '/v1/collectibles/collections';
  const query = formatQuery({
    timeframe,
    orderBy,
    limit,
    cursor,
    keyword,
    ids,
    networks,
    categories,
  });
  const result = await safeFetch<WarehouseItemsData<Collection>, WarehouseError>(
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

interface FetchCollectionActivitiesListArgs {
  orderBy?: OrderBy;
  limit?: number;
  collectionId?: string;
  itemId?: string;
  cursor?: string;
}

export const fetchCollectionActivitiesList = async ({
  orderBy,
  limit,
  collectionId,
  itemId,
  cursor,
}: FetchCollectionActivitiesListArgs) => {
  const path = `/v1/collectibles/collections/${collectionId}/activities`;
  const query = formatQuery({
    orderBy,
    limit,
    itemId,
    cursor,
  });
  const result = await safeFetch<WarehouseItemsData<CollectionActivity>, WarehouseError>(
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

interface FetchCollectiblesListArgs {
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string;
  keyword?: string;
  networks?: string[];
  categories?: string[];
  collections?: string[];
}

export const fetchCollectiblesList = async ({
  orderBy,
  limit,
  cursor,
  keyword,
  networks,
  categories,
  collections,
}: FetchCollectiblesListArgs) => {
  const path = '/v1/collectibles';
  const query = formatQuery({
    orderBy,
    limit,
    cursor,
    keyword,
    networks,
    categories,
    collections,
  });
  const result = await safeFetch<WarehouseItemsData<Collectible>, WarehouseError>(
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

export const fetchCollectible = async (id: string) => {
  const path = `/v1/collectibles/${id}`;
  const result = await safeFetch<Collectible, WarehouseError>(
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
