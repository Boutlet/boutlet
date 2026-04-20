import type { OrderBy } from '~/common/constants';

import { safeFetch } from '../fetch';
import { formatQuery } from '../utils';
import type { News, NewsDetails } from './types/news/news.types';
import type { WarehouseError, WarehouseItemsData } from './types/warehouse.types';
import {
  handleWarehouseError,
  WAREHOUSE_API_URL,
  WAREHOUSE_HEADERS,
} from './warehouse-utils';

interface FetchNewsListArgs {
  orderBy?: OrderBy;
  limit?: number;
  cursor?: string;
  lang?: 'en' | 'ko' | 'ja';
  symbols?: string[];
  categories?: string[];
  tags?: string[];
  urgency?: number;
  keyword?: string;
  from?: number;
  to?: number;
}

export const fetchNewsList = async ({
  orderBy,
  limit,
  cursor,
  lang,
  symbols,
  categories,
  tags,
  urgency,
  keyword,
  from,
  to,
}: FetchNewsListArgs) => {
  const path = '/v1/socials/news';
  const query = formatQuery({
    orderBy,
    limit,
    cursor,
    lang,
    symbols,
    categories,
    tags,
    urgency,
    keyword,
    from,
    to,
  });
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
  const path = `/v1/socials/news/${newsId}`;
  const result = await safeFetch<NewsDetails, WarehouseError>(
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
