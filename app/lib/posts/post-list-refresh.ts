import {
  hashKey,
  type Query,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';

import { ListScopeChangedError } from './home-posts.api';
import type { HomePostsPage, HomePostsScope } from './home-posts.types';
import { PostConnectionsUnavailableError } from './post-connections';
import { type PostListFilters, postListKey } from './post-list';

export const POST_FEED_FRESH_MS = 60_000;
type Data = InfiniteListData<SafePost, HomePostsPage['resources']>;
export type PostListInitialPage = HomePostsPage | Promise<HomePostsPage>;
type PostQuery = Query<Data>;

/** Pagination and local entity/resource changes do not renew the head snapshot. */
export function isPostListStale(data: Data | undefined, now = Date.now()) {
  if (!data) return false;
  const fetchedAt = data.pages[0]?.fetchedAt;
  return (
    !Number.isFinite(fetchedAt) || fetchedAt < 0 || now - fetchedAt >= POST_FEED_FRESH_MS
  );
}

type Bootstrap = {
  page: Promise<HomePostsPage>;
  generation: number;
  previousHeadAt: number;
};
const bootstraps = new WeakMap<QueryClient, Map<string, Bootstrap>>();

function stageBootstrap(
  client: QueryClient,
  query: PostQuery,
  initialPage: PostListInitialPage,
  generation: number,
) {
  let pending = bootstraps.get(client);
  if (!pending) bootstraps.set(client, (pending = new Map()));
  const bootstrap: Bootstrap = {
    page: Promise.resolve(initialPage),
    generation,
    previousHeadAt: query.state.data?.pages[0]?.fetchedAt ?? -Infinity,
  };
  void bootstrap.page.catch(() => undefined);
  pending.set(query.queryHash, bootstrap);
  return () => {
    if (pending.get(query.queryHash) === bootstrap) pending.delete(query.queryHash);
  };
}

/** Consume one current-route SSR head through the normal infinite-query fetch.
 * Never overwrite a whole cache with a streamed page or reuse an old head.
 */
export async function consumePostListBootstrap(
  client: QueryClient,
  queryKey: QueryKey,
  signal: AbortSignal,
): Promise<HomePostsPage | undefined> {
  const pending = bootstraps.get(client);
  const hash = hashKey(queryKey);
  const bootstrap = pending?.get(hash);
  if (!bootstrap) return undefined;
  pending!.delete(hash);
  if (!isListGenerationCurrent(client, bootstrap.generation))
    throw new ListScopeChangedError();
  signal.throwIfAborted();
  let onAbort: () => void = () => undefined;
  try {
    const page = await Promise.race([
      bootstrap.page,
      new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(signal.reason);
        signal.addEventListener('abort', onAbort, { once: true });
      }),
    ]);
    signal.throwIfAborted();
    if (!isListGenerationCurrent(client, bootstrap.generation))
      throw new ListScopeChangedError();
    const latestHeadAt = client.getQueryData<Data>(queryKey)?.pages[0]?.fetchedAt;
    const previousHeadAt = Math.max(
      Number.isFinite(bootstrap.previousHeadAt) ? bootstrap.previousHeadAt : -Infinity,
      Number.isFinite(latestHeadAt) ? latestHeadAt! : -Infinity,
    );
    return Number.isFinite(page.fetchedAt) && page.fetchedAt > previousHeadAt
      ? page
      : undefined;
  } catch (error) {
    signal.throwIfAborted();
    if (!isListGenerationCurrent(client, bootstrap.generation))
      throw new ListScopeChangedError();
    // A failed streamed bootstrap can recover using the same authenticated API.
    if (error instanceof ListScopeChangedError) throw error;
    return undefined;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

type Activation = {
  leases: Set<object>;
  attempted: boolean;
  initialPage?: PostListInitialPage;
  now: () => number;
};
type RefreshRecord = {
  query: PostQuery;
  generation: number;
  activations: Map<string, Activation>;
  running: boolean;
  disposed: boolean;
  unsubscribe: () => void;
};
const refreshes = new WeakMap<QueryClient, Map<string, RefreshRecord>>();

/** One automatic check per route entry, shared by observers and StrictMode mounts.
 * It waits for pagination instead of mistaking fetchNextPage for a head refresh.
 */
export function activatePostListRefresh(
  client: QueryClient,
  scope: HomePostsScope,
  filters: PostListFilters,
  {
    initialPage,
    now = Date.now,
    activationId = 'default',
  }: {
    initialPage?: PostListInitialPage;
    now?: () => number;
    activationId?: string;
  } = {},
) {
  const key = postListKey(scope, filters);
  const query = client.getQueryCache().find<Data>({ queryKey: key, exact: true });
  if (!query || !query.state.data) return () => undefined;
  let records = refreshes.get(client);
  if (!records) refreshes.set(client, (records = new Map()));
  const generation = getListSession(client).generation;
  let record = records.get(query.queryHash);
  if (record && (record.query !== query || record.generation !== generation)) {
    record.disposed = true;
    record.unsubscribe();
    records.delete(query.queryHash);
    record = undefined;
  }
  const dispose = (entry: RefreshRecord) => {
    entry.disposed = true;
    entry.unsubscribe();
    if (records.get(query.queryHash) === entry) records.delete(query.queryHash);
  };
  const active = (entry: RefreshRecord) =>
    [...entry.activations.values()].some((activation) => activation.leases.size);
  const check = (entry: RefreshRecord) => {
    if (entry.disposed) return;
    if (
      !isListGenerationCurrent(client, entry.generation) ||
      client.getQueryCache().get(query.queryHash) !== query
    ) {
      dispose(entry);
      return;
    }
    if (
      query.state.error instanceof PostConnectionsUnavailableError ||
      query.state.error instanceof ListScopeChangedError
    ) {
      // Do not revive protected data with an SSR head queued before access was lost.
      for (const activation of entry.activations.values()) activation.attempted = true;
      return;
    }
    for (const activation of entry.activations.values()) {
      if (!activation.leases.size || activation.attempted) continue;
      if (
        !isPostListStale(query.state.data, activation.now()) &&
        !query.state.isInvalidated
      ) {
        activation.attempted = true;
        continue;
      }
      if (entry.running) {
        // A canceled fetch can already be idle before its promise settles.
        if (query.state.fetchStatus !== 'idle') activation.attempted = true;
        continue;
      }
      if (query.state.fetchStatus !== 'idle') {
        const direction = (
          query.state.fetchMeta as { fetchMore?: { direction?: string } } | null
        )?.fetchMore?.direction;
        if (!direction) activation.attempted = true;
        continue;
      }
      activation.attempted = true;
      entry.running = true;
      const clearBootstrap = activation.initialPage
        ? stageBootstrap(client, query, activation.initialPage, generation)
        : () => undefined;
      void query
        .fetch(undefined, { cancelRefetch: false })
        .catch(() => undefined) // Query retains its error and the existing data for retry.
        .finally(() => {
          clearBootstrap();
          entry.running = false;
          if (!active(entry)) dispose(entry);
          else check(entry);
        });
    }
  };
  if (!record) {
    const entry: RefreshRecord = {
      query,
      generation,
      activations: new Map(),
      running: false,
      disposed: false,
      unsubscribe: () => undefined,
    };
    entry.unsubscribe = client.getQueryCache().subscribe((event) => {
      if (event.query !== query) return;
      if (event.type === 'removed') dispose(entry);
      else if (
        event.type === 'updated' &&
        !entry.running &&
        query.state.fetchStatus === 'idle'
      )
        check(entry);
    });
    records.set(query.queryHash, (record = entry));
  }
  const entry = record;
  let activation = entry.activations.get(activationId);
  if (
    !activation ||
    (!activation.leases.size &&
      (activation.initialPage !== initialPage ||
        (entry.running && query.state.fetchStatus === 'idle')))
  ) {
    activation = { leases: new Set(), attempted: false, initialPage, now };
    entry.activations.set(activationId, activation);
  }
  const lease = {};
  activation.leases.add(lease);
  const currentActivation = activation;
  // Run after effect replay/cleanup so StrictMode does not issue a canceled duplicate.
  queueMicrotask(() => check(entry));
  return () => {
    currentActivation.leases.delete(lease);
    queueMicrotask(() => {
      if (
        !currentActivation.leases.size &&
        entry.activations.get(activationId) === currentActivation
      )
        entry.activations.delete(activationId);
      if (!active(entry) && !entry.running) dispose(entry);
    });
  };
}
