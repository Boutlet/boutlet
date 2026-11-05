import assert from 'node:assert/strict';
import { it } from 'node:test';

import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';

import type { MarketMixedPage } from '~/lib/markets/mixed-feed.types';
import { marketMixedKey } from '~/lib/markets/mixed-feed.types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { loadModule } from '../../../../../tests/helpers/load-module';

class ScopeError extends Error {}
class ResourceError extends Error {
  constructor(public readonly status: number) {
    super('expired');
  }
}
const scope: HomePostsScope = { viewerId: 'viewer-1', language: 'ko' };
const range = { from: 1793836800000, to: 1793840400000 };
const page = (ids: string[], nextCursor: string | null = null): MarketMixedPage => ({
  items: ids.map((id) => ({
    id,
    kind: 'news',
    publishedAt: '2026-11-05T00:00:00Z',
    news: { id },
  })) as MarketMixedPage['items'],
  nextCursor,
  fetchedAt: 123,
  snapshotId: 'snapshot-1',
  pageCursor: 'mm1.snapshot-1.0',
  expiresAt: Date.now() + 60_000,
  resources: {
    filesById: {},
    linkPreviewsById: {},
    codeHtmlsByPostId: {},
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  },
});

function fixture() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const requests: unknown[][] = [];
  let generation = 0;
  let next = async () => ({
    scope,
    mixed: page(['news:head'], 'cursor-1'),
    errors: { mixed: false },
  });
  let observer: InfiniteQueryObserver<any, any, any, any, any>;
  const hooks = loadModule<typeof import('./use-market-stories')>(
    new URL('./use-market-stories.ts', import.meta.url),
    {
      '@tanstack/react-query': {
        useQueryClient: () => client,
        useInfiniteQuery: (options: Record<string, any>) => {
          observer = new InfiniteQueryObserver(client, options as never);
          return observer.getCurrentResult();
        },
      },
      react: { useMemo: (get: () => unknown) => get() },
      '~/lib/lists/types': { LIST_CACHE_TIME: 30 * 60_000 },
      '~/lib/lists/infinite-list': {
        uniqueListItems: (data: { pages: MarketMixedPage[] }) => {
          const seen = new Set<string>();
          return data.pages.flatMap((entry) =>
            entry.items.filter((item) => !seen.has(item.id) && !!seen.add(item.id)),
          );
        },
      },
      '~/lib/lists/list-session': {
        getListSession: () => ({ generation }),
        isListGenerationCurrent: (_client: unknown, current: number) =>
          current === generation,
      },
      '~/lib/markets/market-request': {
        requestMarketResource: async (...args: unknown[]) => {
          requests.push(args);
          return next();
        },
      },
      '~/lib/markets/mixed-feed.types': { marketMixedKey },
      '~/lib/posts/home-posts.api': { ListScopeChangedError: ScopeError },
    },
  );
  return {
    client,
    hooks,
    requests,
    observer: () => observer,
    setNext: (fn: typeof next) => {
      next = fn;
    },
    changeGeneration: () => generation++,
  };
}

it('uses one opaque mixed cursor, range, scope and a stable cache with no implicit head refresh', async () => {
  const f = fixture();
  const options = f.hooks.marketAllStoriesOptions(f.client, {
    scope,
    symbol: 'BTC',
    range,
  });
  const signal = new AbortController().signal;
  await options.queryFn({ pageParam: 'opaque/+cursor=', signal });
  const [path, params, receivedSignal, receivedScope] = f.requests[0] as [
    string,
    URLSearchParams,
    AbortSignal,
    HomePostsScope,
  ];
  assert.equal(path, '/resources/markets/BTC/stories');
  assert.deepEqual(Object.fromEntries(params), {
    tab: 'all',
    from: String(range.from),
    to: String(range.to),
    mixedCursor: 'opaque/+cursor=',
  });
  assert.equal(receivedSignal, signal);
  assert.equal(receivedScope, scope);
  assert.equal(options.gcTime, 30 * 60_000);
  assert.equal(options.refetchOnMount, false);
  assert.equal(options.refetchOnWindowFocus, false);
  assert.equal(options.refetchOnReconnect, false);
  assert.equal(options.retry, false);
  assert.equal(options.getNextPageParam(page([], 'next'), [], null, [null]), 'next');
  assert.equal(
    options.getNextPageParam(page([], 'next'), [], null, [null, 'next']),
    undefined,
  );
  assert.equal(options.getNextPageParam(page([]), [], null, [null]), undefined);
  for (const key of [
    marketMixedKey({ ...scope, viewerId: null }, 'BTC', range),
    marketMixedKey({ ...scope, language: 'ja' }, 'BTC', range),
    marketMixedKey(scope, 'ETH', range),
    marketMixedKey(scope, 'BTC', { ...range, to: range.to + 1 }),
  ])
    assert.notDeepEqual(options.queryKey, key);
  f.client.clear();
});

it('keeps server order and all cached pages on tab remount and back navigation, ignoring a newer SSR head', () => {
  const f = fixture();
  const key = marketMixedKey(scope, 'BTC', range);
  const first = page(['news:first', 'post:second'], 'next');
  const second = page(['news:third']);
  f.client.setQueryData(key, { pages: [first, second], pageParams: [null, 'next'] });
  const result = f.hooks.useMarketAllStories({
    scope,
    symbol: 'BTC',
    range,
    initial: page(['news:new-head']),
  });
  assert.deepEqual(
    result.items.map((item) => item.id),
    ['news:first', 'post:second', 'news:third'],
  );
  assert.equal(result.query.data?.pages.length, 2);
  assert.equal(f.requests.length, 0);
  f.observer().destroy();
  f.client.clear();
});

it('seeds an absent cache only from a first SSR page and merges its post resources', () => {
  const f = fixture();
  const initial = page(['news:head']);
  initial.resources.codeHtmlsByPostId['post-1'] = { code: '<pre>code</pre>' };
  const result = f.hooks.useMarketAllStories({ scope, symbol: 'BTC', range, initial });
  assert.equal(result.query.data?.pages[0], initial);
  assert.equal(result.resources.codeHtmlsByPostId['post-1'].code, '<pre>code</pre>');
  const continuation = f.hooks.useMarketAllStories({
    scope,
    symbol: 'ETH',
    range,
    initial,
    initialCursor: 'continuation',
  });
  assert.equal(continuation.query.data, undefined);
  f.client.clear();
});

it('rejects a response from a previous list generation', async () => {
  const f = fixture();
  f.setNext(async () => {
    f.changeGeneration();
    return { scope, mixed: page(['news:old']), errors: { mixed: false } };
  });
  await assert.rejects(
    f.hooks
      .marketAllStoriesOptions(f.client, { scope, symbol: 'BTC' })
      .queryFn({ pageParam: null, signal: new AbortController().signal }),
    ScopeError,
  );
  f.client.clear();
});

it('retains the frozen list after a 409 continuation and resets only this query on explicit reload', async () => {
  const f = fixture();
  const key = marketMixedKey(scope, 'BTC', range);
  const otherKey = marketMixedKey(scope, 'ETH', range);
  const first = page(['news:old'], 'expired-cursor');
  f.client.setQueryData(otherKey, { pages: [page(['news:eth'])], pageParams: [null] });
  f.setNext(async () => {
    throw new ResourceError(409);
  });
  const result = f.hooks.useMarketAllStories({
    scope,
    symbol: 'BTC',
    range,
    initial: first,
  });
  const observer = f.observer();
  const unsubscribe = observer.subscribe(() => {});
  const failed = await observer.fetchNextPage();
  assert.equal(failed.isError, true);
  assert.equal((failed.error as ResourceError).status, 409);
  assert.deepEqual(failed.data.pages[0].items, first.items);
  assert.equal(f.requests.length, 1);
  f.setNext(async () => ({
    scope,
    mixed: page(['news:fresh']),
    errors: { mixed: false },
  }));
  await result.restart();
  assert.equal((f.requests[1][1] as URLSearchParams).get('mixedCursor'), null);
  assert.deepEqual(
    (f.client.getQueryData(key) as any).pages[0].items.map(
      (item: { id: string }) => item.id,
    ),
    ['news:fresh'],
  );
  assert.equal((f.client.getQueryData(otherKey) as any).pages[0].items[0].id, 'news:eth');
  unsubscribe();
  observer.destroy();
  f.client.clear();
});

it('requests a fresh null-cursor head only when the mixed query is cold', async () => {
  const f = fixture();
  const options = f.hooks.marketAllStoriesOptions(f.client, {
    scope,
    symbol: 'BTC',
    range,
  });
  await options.queryFn({ pageParam: null, signal: new AbortController().signal });
  assert.equal((f.requests[0][1] as URLSearchParams).get('mixedCursor'), null);
  f.client.clear();
});

it('rehydrates each frozen page on an active invalidation without replacing its snapshot or order', async () => {
  const f = fixture();
  const key = marketMixedKey(scope, 'BTC', range);
  const first = page(['news:first', 'post:removed'], 'mm1.snapshot-1.1');
  const second = { ...page(['news:second']), pageCursor: 'mm1.snapshot-1.1' };
  f.client.setQueryData(key, {
    pages: [first, second],
    pageParams: [null, first.nextCursor],
  });
  f.hooks.useMarketAllStories({
    scope,
    symbol: 'BTC',
    range,
    initial: page(['news:new-SSR-head']),
  });
  const observer = f.observer();
  const unsubscribe = observer.subscribe(() => {});
  f.setNext(async () => {
    const cursor = (f.requests.at(-1)![1] as URLSearchParams).get('mixedCursor');
    const mixed =
      cursor === first.pageCursor ? { ...first, items: first.items.slice(0, 1) } : second;
    return { scope, mixed, errors: { mixed: false } };
  });
  await f.client.invalidateQueries({ queryKey: key, exact: true });
  assert.deepEqual(
    f.requests.map((request) => (request[1] as URLSearchParams).get('mixedCursor')),
    [first.pageCursor, second.pageCursor],
  );
  const cached = f.client.getQueryData<{ pages: MarketMixedPage[] }>(key)!;
  assert.equal(cached.pages.length, 2);
  assert.deepEqual(
    cached.pages.flatMap((entry) => entry.items.map((item) => item.id)),
    ['news:first', 'news:second'],
  );
  assert.ok(cached.pages.every((entry) => entry.snapshotId === 'snapshot-1'));
  unsubscribe();
  observer.destroy();
  f.client.clear();
});
