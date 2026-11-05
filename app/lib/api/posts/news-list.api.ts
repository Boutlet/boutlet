import type { HandledError, ItemsData } from '~/common/types/common.types';
import { safeFetch } from '~/lib/fetch';
import type { News } from '~/lib/warehouse/types/news/news.types';
import {
  formatPostsNewsQuery,
  type NewsListQueryArgs,
} from '~/lib/warehouse/warehouse-news-query';

export async function newsList(args: NewsListQueryArgs) {
  const query = formatPostsNewsQuery(args);
  const response = await safeFetch<ItemsData<News>, HandledError>(
    `/api/posts/news?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
