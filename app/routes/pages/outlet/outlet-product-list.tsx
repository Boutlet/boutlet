import {
  hashKey,
  type InfiniteData,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useRevalidator, useSearchParams } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import { useListScrollRestoration } from '~/hooks/use-list-scroll-restoration';
import { LIST_SCROLL_SNAPSHOT_TTL } from '~/lib/lists/list-scroll-snapshot';
import {
  type OutletListing,
  type OutletLoaderData,
  outletProductKey,
} from '~/lib/outlet/outlet.types';
import {
  outletInfiniteOptions,
  outletNextCursor,
  outletProducts,
  OutletResourceError,
} from '~/lib/outlet/outlet-list';
import { outletQueryParams } from '~/lib/outlet/outlet-query';

import { OutletCard } from './outlet-card';
import { outletCopy } from './outlet-copy';

export function OutletProductList({
  data,
  library = false,
  favorites = false,
  loading = false,
}: {
  data: OutletLoaderData;
  library?: boolean;
  favorites?: boolean;
  loading?: boolean;
}) {
  const copy = outletCopy(data.scope.language);
  const [params] = useSearchParams();
  const initialCursor = params.get('cursor');
  const revalidator = useRevalidator();
  const queryClient = useQueryClient();
  const queryOptions = useMemo(
    () => outletInfiniteOptions(data, library, initialCursor, favorites),
    [data, library, initialCursor, favorites],
  );
  const queryKey = queryOptions.queryKey;
  const keyHash = hashKey(queryKey);
  const retainedGeometry = useRef({ key: '', height: 0 });
  const [appliedLoader, setAppliedLoader] = useState<OutletListing | null>(null);
  const needsLoaderSync = appliedLoader !== data.listing;
  const query = useInfiniteQuery({
    ...queryOptions,
    staleTime: Infinity,
    gcTime: LIST_SCROLL_SNAPSHOT_TTL,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
  const { refetch } = query;
  // Refresh every retained page before restoring a returning visitor's scroll.
  // Loader page one is authoritative; later pages follow its fresh cursor chain.
  // During refresh only safe, fresh loader data is rendered, never cached access.
  useLayoutEffect(() => {
    let active = true;
    const synchronize = async () => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (!active) return;
      const previous =
        queryClient.getQueryData<InfiniteData<OutletListing, string | null>>(queryKey);
      if (previous && previous.pages.length > 1) {
        const refreshed = await refetch();
        if (!active) return;
        if (!refreshed.isError) {
          setAppliedLoader(data.listing);
          return;
        }
      }
      queryClient.setQueryData<InfiniteData<OutletListing, string | null>>(queryKey, {
        pages: [data.listing],
        pageParams: [initialCursor],
      });
      setAppliedLoader(data.listing);
    };
    void synchronize();
    return () => {
      active = false;
    };
  }, [data.listing, initialCursor, queryKey, queryClient, refetch]);
  const pages = needsLoaderSync ? [data.listing] : query.data.pages;
  const items = outletProducts(pages);
  const { fetchNextPage } = query;
  const loadMore = useCallback(
    () => fetchNextPage({ cancelRefetch: false }),
    [fetchNextPage],
  );
  const next = outletNextCursor(
    pages[pages.length - 1],
    needsLoaderSync ? [initialCursor] : query.data.pageParams,
  );
  const sentinelRef = useInfiniteListSentinel({
    enabled: Boolean(
      next && !loading && !needsLoaderSync && !query.isFetching && !query.isError,
    ),
    loadMore,
    scopeKey: keyHash,
    progressKey: next ?? '',
    loadedPageCount: pages.length,
    itemCount: items.length,
    viewportMultiplier: 1,
  });
  const listRef = useListScrollRestoration({
    queryKey,
    scopeKey: hashKey([data.scope.viewerId, data.scope.language]),
    ready: !needsLoaderSync,
    itemCount: items.length,
    dataRevision: items.map(outletProductKey).join(','),
    viewKey: 'product-grid',
  });
  // Keep the scrollport height during a focus refresh while stale access data
  // is hidden. Otherwise replacing a deep list with page one clamps scrollTop.
  useLayoutEffect(() => {
    const element = listRef.current;
    if (!element) return;
    if (needsLoaderSync) {
      if (retainedGeometry.current.key === keyHash)
        element.style.minHeight = `${retainedGeometry.current.height}px`;
      else element.style.minHeight = '';
    } else {
      element.style.minHeight = '';
      retainedGeometry.current = {
        key: keyHash,
        height: element.getBoundingClientRect().height,
      };
    }
  }, [needsLoaderSync, keyHash, listRef, items.length, query.dataUpdatedAt]);
  const expired =
    query.error instanceof OutletResourceError &&
    [400, 401, 409, 410].includes(query.error.status);
  const base = favorites ? '/outlet/favorites' : library ? '/outlet/library' : '/outlet';
  const unfiltered =
    !data.filters.q &&
    data.filters.category === 'all' &&
    (data.filters.type ?? 'all') === 'all';
  const unfilteredFavorites = favorites && unfiltered;
  const resetPath = `${base}?${outletQueryParams(data.filters)}`;
  return (
    <div
      ref={listRef}
      aria-busy={loading || needsLoaderSync || query.isFetchingNextPage}
      className="space-y-6"
    >
      {items.length > 0 ? (
        <div className="grid grid-cols-1 items-stretch gap-3 @min-[480px]:grid-cols-2 @min-[720px]:grid-cols-3 @min-[1000px]:grid-cols-4 @min-[1280px]:gap-4">
          {items.map((product) => (
            <OutletCard
              key={outletProductKey(product)}
              product={product}
              language={data.scope.language}
              library={library}
              viewerId={data.scope.viewerId}
            />
          ))}
        </div>
      ) : (
        !next && (
          <div className="space-y-4 rounded-2xl border border-border-subtle px-5 py-16 text-center">
            <p className="text-sm text-muted-foreground">
              {unfiltered
                ? favorites
                  ? copy.emptyFavorites
                  : library
                    ? copy.emptyLibrary
                    : copy.empty
                : favorites
                  ? copy.emptyFavoritesFiltered
                  : copy.empty}
            </p>
            <Button
              nativeButton={false}
              render={<Link to={unfilteredFavorites ? '/outlet' : base} />}
              appearance="outline"
              tone="neutral"
              size="sm"
            >
              {unfilteredFavorites ? copy.browseProducts : copy.reset}
            </Button>
          </div>
        )
      )}
      <div
        ref={sentinelRef}
        className="flex min-h-16 flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
      >
        {query.isError ? (
          <>
            <p role="alert">{expired ? copy.invalid : copy.loadError}</p>
            {expired ? (
              <Button
                nativeButton={false}
                render={
                  <Link
                    to={resetPath}
                    onClick={() => {
                      if (!initialCursor) void revalidator.revalidate();
                    }}
                  />
                }
                appearance="outline"
                tone="neutral"
              >
                {copy.first}
              </Button>
            ) : (
              <Button appearance="outline" tone="neutral" onClick={() => void loadMore()}>
                {copy.retry}
              </Button>
            )}
          </>
        ) : query.isFetchingNextPage || loading || needsLoaderSync ? (
          <p role="status">{copy.loading}</p>
        ) : next ? (
          <Button appearance="ghost" tone="neutral" onClick={() => void loadMore()}>
            {copy.loadMore}
          </Button>
        ) : items.length > 0 ? (
          <p role="status">{copy.end}</p>
        ) : null}
      </div>
    </div>
  );
}
