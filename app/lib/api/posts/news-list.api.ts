import type { HandledError, ItemsData } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';
import type { News } from '~/lib/warehouse/types/news/news.types';

interface NewsListArgs {
  symbols?: string[];
  urgency?: number;
  orderBy?: 'desc' | 'asc';
  limit?: number;
  cursor?: string | null;
}

export async function newsList(args: NewsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<ItemsData<News>, HandledError>(
    `/api/posts/news?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
