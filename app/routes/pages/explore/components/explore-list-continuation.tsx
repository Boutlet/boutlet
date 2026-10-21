import { hashKey } from '@tanstack/react-query';
import { useCallback } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useInfiniteListSentinel } from '~/hooks/use-infinite-list-sentinel';
import {
  EXPLORE_AUTO_LOAD_LIMIT,
  EXPLORE_ISSUES_LIMIT,
} from '~/lib/explore/explore-filters';
import type { useExplorePosts } from '~/lib/explore/use-explore-posts';
import { useUiTranslation } from '~/lib/i18n';
import {
  DiscoveryCursorExpiredError,
  ListScopeChangedError,
} from '~/lib/posts/home-posts.api';

export function ExploreListContinuation({
  query,
  itemCount,
  scopeKey,
  active = true,
  reload,
  errorMessage,
  loadingLabel,
  completeMessage,
}: {
  query: ReturnType<typeof useExplorePosts>;
  itemCount: number;
  scopeKey: string;
  active?: boolean;
  reload: () => void;
  errorMessage: string;
  loadingLabel: string;
  completeMessage: string;
}) {
  const ui = useUiTranslation();
  const { fetchNextPage } = query;
  const loadMore = useCallback(
    () => fetchNextPage({ cancelRefetch: false }),
    [fetchNextPage],
  );
  // Counting loaded pages keeps the automatic budget after tab remounts and
  // prevents deletions or overlapping results from extending it beyond 100.
  const autoLoad =
    active &&
    (query.data?.pages.length ?? 0) * EXPLORE_ISSUES_LIMIT < EXPLORE_AUTO_LOAD_LIMIT &&
    itemCount < EXPLORE_AUTO_LOAD_LIMIT &&
    query.hasNextPage &&
    !query.isPending &&
    !query.isFetching &&
    !query.isError;
  const sentinel = useInfiniteListSentinel({
    enabled: autoLoad,
    loadMore,
    viewportMultiplier: 1.5,
    scopeKey,
    loadedPageCount: query.data?.pages.length ?? 0,
    itemCount,
    progressKey: hashKey([
      query.data?.pages.length,
      query.data?.pages[0]?.fetchedAt,
      query.data?.pages.at(-1)?.fetchedAt,
      query.data?.pages.at(-1)?.nextCursor,
    ]),
  });
  const retry = () => {
    if (query.error instanceof ListScopeChangedError) reload();
    else if (query.error instanceof DiscoveryCursorExpiredError) void query.refetch();
    else if (query.isFetchNextPageError) void loadMore();
    else void query.refetch();
  };

  return (
    <div
      ref={sentinel}
      className="flex min-h-12 items-center justify-center py-3"
      aria-live="polite"
    >
      {query.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground"
        >
          <p>{errorMessage}</p>
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={retry}
            loading={query.isFetching}
          >
            {ui('explore.tryAgain_0c767')}
          </Button>
        </div>
      ) : query.isFetchingNextPage ? (
        <div
          role="status"
          className="flex items-center gap-3 text-sm text-muted-foreground"
        >
          <Skeleton className="h-4 w-4 rounded-full" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </div>
      ) : query.hasNextPage ? (
        <Button
          appearance="outline"
          tone="neutral"
          size="sm"
          className="w-full"
          onClick={() => void loadMore()}
          disabled={query.isFetching || query.isPending}
        >
          {ui('explore.morePosts')}
        </Button>
      ) : !query.isPending && !query.isFetching && itemCount > 0 ? (
        <p className="text-center text-sm text-muted-foreground">{completeMessage}</p>
      ) : null}
    </div>
  );
}
