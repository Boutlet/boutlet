import {
  hashKey,
  notifyManager,
  type QueryKey,
  useQueryClient,
} from '@tanstack/react-query';
import {
  type ReactNode,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';
import { Await } from 'react-router';

import { seedStreamedList } from '~/lib/lists/infinite-list';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData, ListPage } from '~/lib/lists/types';

/** Subscribe to cached data without starting an initial HTTP request. */
export function StreamedInfiniteListBoundary<Item, Resources>({
  queryKey,
  page,
  generation,
  fallback,
  errorElement,
  staleElement = errorElement,
  children,
}: {
  queryKey: QueryKey;
  page?: Promise<ListPage<Item, Resources>>;
  generation?: number;
  fallback: ReactNode;
  errorElement: ReactNode;
  staleElement?: ReactNode;
  children: ReactNode;
}) {
  // Observe even when a cached list wins or this render is abandoned.
  // Keep the original rejected promise so Await can still render its error state.
  if (page) void page.catch(() => undefined);
  const client = useQueryClient();
  const [initialGeneration] = useState(() => getListSession(client).generation);
  const expectedGeneration = generation ?? initialGeneration;
  const queryHash = hashKey(queryKey);
  const subscribe = useCallback(
    (onChange: () => void) => {
      const notify = notifyManager.batchCalls(onChange);
      return client.getQueryCache().subscribe((event) => {
        if (event.query.queryHash === queryHash) notify();
      });
    },
    [client, queryHash],
  );
  const snapshot = () => client.getQueryData<InfiniteListData<Item, Resources>>(queryKey);
  // No cache is prefetched outside this boundary on the initial document.
  // If a caller adds SSR prefetching, its cache must also be sent for hydration.
  const cached = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!isListGenerationCurrent(client, expectedGeneration)) return staleElement;
  if (cached) return children;
  if (!page) return errorElement;

  return (
    <Suspense fallback={fallback}>
      <Await resolve={page} errorElement={errorElement}>
        {(resolved) => (
          <Seed
            queryKey={queryKey}
            page={resolved}
            generation={expectedGeneration}
            fallback={staleElement}
          >
            {children}
          </Seed>
        )}
      </Await>
    </Suspense>
  );
}

function Seed<Item, Resources>({
  queryKey,
  page,
  generation,
  fallback,
  children,
}: {
  queryKey: QueryKey;
  page: ListPage<Item, Resources>;
  generation?: number;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const client = useQueryClient();
  // Like Query's initialData, this seeds synchronously before the observer renders.
  // An abandoned/late loader cannot replace an existing list or cross an auth epoch.
  return seedStreamedList(client, queryKey, page, generation) ? children : fallback;
}
