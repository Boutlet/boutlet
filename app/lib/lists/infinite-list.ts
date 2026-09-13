import {
  infiniteQueryOptions,
  isServer,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';

import { isListGenerationCurrent } from './list-session';
import { type InfiniteListData, LIST_CACHE_TIME, type ListPage } from './types';

export function createInfiniteListOptions<Item extends { id: string }, Resources>({
  queryKey,
  fetchPage,
}: {
  queryKey: QueryKey;
  fetchPage: (args: {
    cursor: string | null;
    signal: AbortSignal;
  }) => Promise<ListPage<Item, Resources>>;
}) {
  return infiniteQueryOptions({
    queryKey,
    queryFn: ({ pageParam, signal }) => fetchPage({ cursor: pageParam, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage, _pages, _lastParam, pageParams) => {
      const cursor = lastPage.nextCursor;
      // A repeated cursor must not produce an endless intersection-observer loop.
      return cursor && !pageParams.includes(cursor) ? cursor : undefined;
    },
    gcTime: isServer ? Infinity : LIST_CACHE_TIME,
    staleTime: 60_000,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** Only fill an absent list. Timestamps never replace pages or optimistic edits. */
export function seedStreamedList<Item, Resources>(
  client: QueryClient,
  queryKey: QueryKey,
  page: ListPage<Item, Resources>,
  generation?: number,
) {
  if (!isListGenerationCurrent(client, generation)) return false;
  if (client.getQueryData(queryKey) !== undefined) return true;
  client.setQueryDefaults(queryKey, { gcTime: isServer ? Infinity : LIST_CACHE_TIME });
  client.setQueryData<InfiniteListData<Item, Resources>>(
    queryKey,
    (existing) => existing ?? { pages: [page], pageParams: [null] },
    { updatedAt: page.fetchedAt },
  );
  return true;
}

/** Keep page data intact while presenting each entity once across overlapping pages. */
export function uniqueListItems<Item extends { id: string }, Resources>(
  data: Pick<InfiniteListData<Item, Resources>, 'pages'>,
) {
  const seen = new Set<string>();
  return data.pages.flatMap((page) =>
    page.items.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    }),
  );
}
