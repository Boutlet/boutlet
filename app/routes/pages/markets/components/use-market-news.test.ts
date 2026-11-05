import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { MarketStoriesData } from '~/lib/markets/types';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import {
  newsArticleFixture,
  newsCursorFixture,
} from '../../../../../tests/fixtures/warehouse-news';
import { loadModule } from '../../../../../tests/helpers/load-module';

function fixture() {
  const scope: HomePostsScope = { viewerId: 'viewer-1', language: 'ko-KR' };
  const range = { from: 1793836800000, to: 1793840400000 };
  const article = newsArticleFixture();
  const initial = { items: [article], cursor: newsCursorFixture };
  const requests: unknown[][] = [];
  let options: Record<string, any>;
  let response: Pick<MarketStoriesData, 'news' | 'errors'> = {
    news: initial,
    errors: { posts: false, news: false },
  };
  const hooks = loadModule<typeof import('./use-market-stories')>(
    new URL('./use-market-stories.ts', import.meta.url),
    {
      '@tanstack/react-query': {
        useInfiniteQuery: (args: Record<string, any>) => {
          options = args;
          return { data: args.initialData };
        },
      },
      react: { useMemo: (get: () => unknown) => get() },
      '~/lib/lists/infinite-list': {},
      '~/lib/lists/list-session': {},
      '~/lib/lists/types': {},
      '~/lib/markets/mixed-feed.types': {},
      '~/lib/markets/market-request': {
        requestMarketResource: async (...args: unknown[]) => {
          requests.push(args);
          return response;
        },
      },
      '~/lib/posts/home-posts.api': {},
    },
  );
  return {
    scope,
    range,
    article,
    initial,
    requests,
    hooks,
    options: () => options,
    setResponse: (next: typeof response) => {
      response = next;
    },
  };
}

it('seeds flat SSR news and versions cache by viewer, locale, asset and range', () => {
  const f = fixture();
  const result = f.hooks.useMarketNews({
    scope: f.scope,
    symbol: 'BTC',
    range: f.range,
    initial: f.initial,
  });
  assert.deepEqual(result.items, [f.article]);
  assert.deepEqual(f.options().initialData, { pages: [f.initial], pageParams: [null] });
  assert.ok(result.queryKey.includes('warehouse-postgres-v1'));
  for (const key of [
    f.hooks.marketNewsKey({ ...f.scope, viewerId: 'viewer-2' }, 'BTC', f.range),
    f.hooks.marketNewsKey({ ...f.scope, language: 'ja' }, 'BTC', f.range),
    f.hooks.marketNewsKey(f.scope, 'ETH', f.range),
    f.hooks.marketNewsKey(f.scope, 'BTC', { ...f.range, to: f.range.to + 1 }),
  ])
    assert.notDeepEqual(result.queryKey, key);
});

it('forwards opaque cursor, locale scope and range to the news proxy and stops repeated or exhausted pages', async () => {
  const f = fixture();
  f.hooks.useMarketNews({
    scope: f.scope,
    symbol: 'BTC',
    range: f.range,
    initial: f.initial,
  });
  const signal = new AbortController().signal;
  assert.deepEqual(
    await f.options().queryFn({ pageParam: newsCursorFixture, signal }),
    f.initial,
  );
  const [path, params, requestedSignal, scope] = f.requests[0] as [
    string,
    URLSearchParams,
    AbortSignal,
    HomePostsScope,
  ];
  assert.equal(path, '/resources/markets/BTC/stories');
  assert.deepEqual(Object.fromEntries(params), {
    tab: 'news',
    from: String(f.range.from),
    to: String(f.range.to),
    newsCursor: newsCursorFixture,
  });
  assert.equal(requestedSignal, signal);
  assert.equal(scope, f.scope);
  assert.equal(
    f.options().getNextPageParam(f.initial, [], null, [null]),
    newsCursorFixture,
  );
  assert.equal(
    f.options().getNextPageParam(f.initial, [], null, [null, newsCursorFixture]),
    undefined,
  );
  assert.equal(
    f.options().getNextPageParam({ items: [], cursor: null }, [], null, [null]),
    undefined,
  );
  f.setResponse({ news: null, errors: { posts: false, news: true } });
  await assert.rejects(
    f.options().queryFn({ pageParam: newsCursorFixture, signal }),
    /Market news unavailable/,
  );
});
