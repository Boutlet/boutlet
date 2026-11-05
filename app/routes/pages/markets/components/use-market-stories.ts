import {
  type QueryClient,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { createInfiniteListOptions, uniqueListItems } from '~/lib/lists/infinite-list';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { LIST_CACHE_TIME } from '~/lib/lists/types';
import { requestMarketResource } from '~/lib/markets/market-request';
import { marketMixedKey, type MarketMixedPage } from '~/lib/markets/mixed-feed.types';
import type { MarketRange, MarketStoriesData } from '~/lib/markets/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

type MarketStoriesQueryProps = {
  scope: HomePostsScope;
  symbol: string;
  range?: MarketRange;
};

/** A continuation belongs to the frozen server snapshot, including its source order. */
export function marketAllStoriesOptions(
  client: QueryClient,
  { scope, symbol, range }: MarketStoriesQueryProps,
) {
  const queryKey = marketMixedKey(scope, symbol, range);
  return {
    queryKey,
    initialPageParam: null as string | null,
    queryFn: async ({
      pageParam,
      signal,
    }: {
      pageParam: string | null;
      signal: AbortSignal;
    }) => {
      const generation = getListSession(client).generation;
      const params = new URLSearchParams({ tab: 'all' });
      if (range?.from !== null && range?.from !== undefined && range.to !== null) {
        params.set('from', String(range.from));
        params.set('to', String(range.to));
      }
      // Active invalidations rehydrate the frozen head; only a cold query or an
      // explicit restart may request a new snapshot.
      const cursor =
        pageParam ??
        client.getQueryData<{ pages: MarketMixedPage[] }>(queryKey)?.pages[0]?.pageCursor;
      if (cursor) params.set('mixedCursor', cursor);
      const data = await requestMarketResource<
        Pick<MarketStoriesData, 'scope' | 'mixed' | 'errors'>
      >(
        `/resources/markets/${encodeURIComponent(symbol)}/stories`,
        params,
        signal,
        scope,
      );
      if (!isListGenerationCurrent(client, generation)) throw new ListScopeChangedError();
      if (data.errors.mixed || !data.mixed) throw new Error('Market stories unavailable');
      return data.mixed;
    },
    getNextPageParam: (
      last: MarketMixedPage,
      _pages: MarketMixedPage[],
      _lastParam: string | null,
      pageParams: (string | null)[],
    ) =>
      last.nextCursor && !pageParams.includes(last.nextCursor)
        ? last.nextCursor
        : undefined,
    gcTime: LIST_CACHE_TIME,
    staleTime: 60_000,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  } as const;
}

export function useMarketAllStories({
  initial,
  initialCursor,
  ...props
}: MarketStoriesQueryProps & {
  initial: MarketMixedPage | null;
  initialCursor?: string | null;
}) {
  const client = useQueryClient();
  const options = marketAllStoriesOptions(client, props);
  // Initial data only fills an absent query. Back navigation keeps all cached pages.
  // An SSR continuation is never a new list head.
  const head = initialCursor ? null : initial;
  const query = useInfiniteQuery({
    ...options,
    initialData: head ? { pages: [head], pageParams: [null] } : undefined,
    initialDataUpdatedAt: head?.fetchedAt,
  });
  const items = useMemo(
    () => (query.data ? uniqueListItems(query.data) : []),
    [query.data],
  );
  const resources = useMemo(() => {
    const merged: HomePostsPage['resources'] = {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    };
    for (const page of query.data?.pages ?? [])
      for (const key of Object.keys(merged) as (keyof typeof merged)[])
        Object.assign(merged[key], page.resources[key]);
    return merged;
  }, [query.data]);
  return {
    query,
    queryKey: options.queryKey,
    items,
    resources,
    restart: async () => {
      const filters = { queryKey: options.queryKey, exact: true };
      const generation = getListSession(client).generation;
      await client.cancelQueries(filters);
      if (!isListGenerationCurrent(client, generation)) return;
      // resetQueries would restore the SSR head and replay its pageCursor.
      client.setQueryData(options.queryKey, { pages: [], pageParams: [] });
      return query.refetch();
    },
  };
}

/** Keep preloading isolated by the exact viewer, asset, and date-filter cache scope. */
export function marketPostsKey(
  scope: HomePostsScope,
  symbol: string,
  range?: MarketRange,
) {
  return [
    'lists',
    'posts',
    scope,
    {
      market: true,
      relatedAssets: [symbol],
      from: range?.from ?? null,
      to: range?.to ?? null,
      excludeBlockedUsers: true,
    },
  ];
}

export function marketNewsKey(
  scope: HomePostsScope,
  symbol: string,
  range?: MarketRange,
) {
  return [
    'markets',
    'news',
    'warehouse-postgres-v1',
    scope,
    symbol,
    { from: range?.from ?? null, to: range?.to ?? null },
  ];
}

export function useMarketPosts({
  scope,
  symbol,
  range,
  initial,
}: MarketStoriesQueryProps & { initial: HomePostsPage | null }) {
  const client = useQueryClient();
  const from = range?.from ?? null;
  const to = range?.to ?? null;
  const queryKey = marketPostsKey(scope, symbol, range);
  const query = useInfiniteQuery({
    ...createInfiniteListOptions<SafePost, HomePostsPage['resources']>({
      queryKey,
      fetchPage: async ({ cursor, signal }) => {
        const generation = getListSession(client).generation;
        const params = new URLSearchParams({ tab: 'posts' });
        if (from !== null && to !== null) {
          params.set('from', String(from));
          params.set('to', String(to));
        }
        if (cursor) params.set('postsCursor', cursor);
        const data = await requestMarketResource<
          Pick<MarketStoriesData, 'scope' | 'posts' | 'errors'>
        >(
          `/resources/markets/${encodeURIComponent(symbol)}/stories`,
          params,
          signal,
          scope,
        );
        if (!isListGenerationCurrent(client, generation))
          throw new ListScopeChangedError();
        if (data.errors.posts || !data.posts) throw new Error('Market posts unavailable');
        return data.posts;
      },
    }),
    initialData: initial ? { pages: [initial], pageParams: [null] } : undefined,
    initialDataUpdatedAt: initial?.fetchedAt,
  });
  const items = useMemo(
    () => (query.data ? uniqueListItems(query.data) : []),
    [query.data],
  );
  const resources = useMemo(() => {
    const merged: HomePostsPage['resources'] = {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    };
    for (const page of query.data?.pages ?? [])
      for (const key of Object.keys(merged) as (keyof typeof merged)[])
        Object.assign(merged[key], page.resources[key]);
    return merged;
  }, [query.data]);

  return { query, queryKey, items, resources };
}

export function useMarketNews({
  scope,
  symbol,
  range,
  initial,
}: MarketStoriesQueryProps & { initial: MarketStoriesData['news'] }) {
  const from = range?.from ?? null;
  const to = range?.to ?? null;
  const queryKey = marketNewsKey(scope, symbol, range);
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ tab: 'news' });
      if (from !== null && to !== null) {
        params.set('from', String(from));
        params.set('to', String(to));
      }
      if (pageParam) params.set('newsCursor', pageParam);
      const data = await requestMarketResource<MarketStoriesData>(
        `/resources/markets/${encodeURIComponent(symbol)}/stories`,
        params,
        signal,
        scope,
      );
      if (data.errors.news || !data.news) throw new Error('Market news unavailable');
      return data.news;
    },
    initialData: initial ? { pages: [initial], pageParams: [null] } : undefined,
    getNextPageParam: (last, _pages, _param, params) =>
      last.cursor && !params.includes(last.cursor) ? last.cursor : undefined,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const items = useMemo(
    () => [
      ...new Map(
        query.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]) ??
          [],
      ).values(),
    ],
    [query.data],
  );

  return { query, queryKey, items };
}
