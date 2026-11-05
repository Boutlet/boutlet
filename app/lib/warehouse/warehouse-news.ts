import { safeFetch } from '../fetch';
import type { News } from './types/news/news.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import { formatNewsQuery, type NewsListQueryArgs } from './warehouse-news-query';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

export const fetchNewsList = async (args: NewsListQueryArgs) => {
  const path = '/v1/socials/news';
  const query = formatNewsQuery(args);
  const result = await safeFetch<WarehouseItemsData<News>, WarehouseError>(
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

export const fetchNews = async (newsId: string) => {
  const path = `/v1/socials/news/${encodeURIComponent(newsId)}`;
  const result = await safeFetch<News, WarehouseError>(`${WAREHOUSE_API_URL}${path}`, {
    method: 'GET',
    headers: WAREHOUSE_HEADERS,
  });
  if (result.ok === false) {
    throw handleWarehouseError(result);
  }
  return result.data;
};
