import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { ListPrefetchGate } from '~/lib/lists/list-prefetch';

const requirePackage = createRequire(import.meta.url);
class ScopeError extends Error {}
class ResourceError extends Error {
  constructor(public readonly status: number) {
    super('market error');
  }
}

function fixture() {
  const sentinels: Record<string, any>[] = [];
  const masonry: Record<string, any>[] = [];
  const buttons: Record<string, any>[] = [];
  let refIndex = 0;
  const refs: { current: unknown }[] = [];
  const effects: (() => void)[] = [];
  const nextCalls: { kind: string; cancelRefetch: boolean }[] = [];
  const post = { id: 'post-1', publishedAt: '2026-10-20T12:00:00Z' };
  const article = { id: 'news-1', publishedAt: '2026-10-20T11:00:00Z' };
  const query = (kind: string) => ({
    data: {
      pages: [
        {
          items: kind === 'post' ? [post] : [article],
          nextCursor: 'post-next',
          cursor: 'news-next',
          fetchedAt: 123,
        },
      ],
    },
    dataUpdatedAt: 123,
    hasNextPage: true,
    isPending: false,
    isFetching: false,
    isFetchingNextPage: false,
    isError: false,
    error: null,
    fetchNextPage: async (options: { cancelRefetch: boolean }) => {
      nextCalls.push({ kind, ...options });
      return { isError: false };
    },
    refetch: async () => {},
  });
  const posts = query('post');
  const news = query('news');
  const mixed = {
    ...query('mixed'),
    data: {
      pages: [
        {
          items: [
            { id: 'news:news-1', kind: 'news', news: article },
            { id: 'post:post-1', kind: 'post', post },
          ],
          nextCursor: 'mixed-next',
          snapshotId: 'snapshot-1',
          fetchedAt: 123,
        },
      ],
    },
    isFetchNextPageError: false,
  };
  let restarts = 0;
  const resources = {};
  const provider = ({ children }: { children: ReactNode }) => children;
  const client = {};
  const mocks: Record<string, any> = {
    react: {
      ...requirePackage('react'),
      useRef: (initial: unknown) => {
        const index = refIndex++;
        return (refs[index] ??= { current: initial });
      },
      useEffect: (effect: () => void) => effects.push(effect),
    },
    '@tanstack/react-query': { hashKey: JSON.stringify, useQueryClient: () => client },
    'tailwind-variants': {
      cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    },
    'lucide-react': { ArrowUpRight: () => null },
    '~/components/data/virtual-masonry': {
      VirtualMasonry: (props: Record<string, any>) => {
        masonry.push(props);
        return <div data-items={props.items.length} />;
      },
    },
    '~/components/domain/post/comments/post-comments-overlay': {
      PostCommentsOverlayProvider: provider,
    },
    '~/components/domain/post/comments/post-comments-overlay-context': {
      useOpenPostComments: () => () => {},
    },
    '~/components/domain/post/post-feed-list': {
      PostFeedSkeleton: () => <span>loading</span>,
      PostFeedError: () => <span role="alert">error</span>,
    },
    '~/components/domain/post/post-item': {
      PostReactionMenuProvider: provider,
      PostArticleItem: () => null,
      PostItem: () => null,
    },
    '~/components/ui/primitives/button': {
      Button: (props: Record<string, any>) => {
        buttons.push(props);
        return <button disabled={props.disabled}>{props.children}</button>;
      },
    },
    '~/components/ui/patterns/lazy-image': { LazyImage: () => null },
    '~/components/svg/ai/ai-fill.svg?react': { default: () => null },
    '~/hooks/use-infinite-list-sentinel': {
      useInfiniteListSentinel: (options: Record<string, any>) => {
        sentinels.push(options);
        return () => {};
      },
    },
    '~/hooks/use-media-query': { useTabletOrDesktopQuery: () => true },
    '~/hooks/use-root-loader-data': { __esModule: true, default: () => ({ user: null }) },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/lib/date': { getTimeAgo: () => '' },
    '~/lib/markets/presentation': { safeExternalMarketUrl: () => null },
    '~/lib/posts/home-posts.api': { ListScopeChangedError: ScopeError },
    '~/lib/markets/market-request': { MarketResourceError: ResourceError },
    '~/lib/markets/mixed-feed.types': { MARKET_MIXED_VERSION: 1 },
    '~/lib/posts/home-posts-cache': { refreshCachedPostFiles: async () => {} },
    '~/lib/posts/post-bout-presentation': { getPostFeedPresentation: () => 'post' },
    '~/lib/posts/views/use-post-views': { usePostViews: () => ({}) },
    '~/stores/use-post-feed-view': {
      usePostFeedView: (select: (store: unknown) => unknown) =>
        select({ expandedPosts: new Set(), setPostExpanded: () => {} }),
    },
    '~/stores/use-root-scroll-store': {
      useRootScrollStore: (select: (store: unknown) => unknown) =>
        select({ rootEl: null }),
    },
    './market-controls': {
      MarketError: (props: Record<string, any>) => {
        buttons.push(props);
        return <span role="alert">error</span>;
      },
    },
    './use-market-stories': {
      useMarketAllStories: (props: Record<string, any>) => ({
        query: mixed,
        queryKey: ['lists', 'market-mixed', props.scope, props.symbol, props.range],
        items: mixed.data.pages.flatMap((page) => page.items),
        resources,
        restart: () => {
          restarts++;
        },
      }),
      useMarketPosts: (props: Record<string, any>) => ({
        query: posts,
        queryKey: ['posts', props.scope, props.symbol, props.range],
        items: [post],
        resources,
      }),
      useMarketNews: (props: Record<string, any>) => ({
        query: news,
        queryKey: ['news', props.scope, props.symbol, props.range],
        items: [article],
      }),
    },
  };
  function load(path: string) {
    const source = ts.transpileModule(
      readFileSync(new URL(path, import.meta.url), 'utf8'),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText;
    const module = { exports: {} as Record<string, any> };
    new Function('require', 'module', 'exports', source)(
      (name: string) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        if (['react', 'react/jsx-runtime'].includes(name)) return requirePackage(name);
        throw new Error(`Unexpected live dependency: ${name}`);
      },
      module,
      module.exports,
    );
    return module.exports;
  }
  const News = load('./market-news.tsx');
  mocks['./market-news'] = News;
  const components = {
    posts: load('./market-post-feed.tsx').MarketPostFeed,
    news: News.MarketNews,
    all: load('./market-all-stories.tsx').MarketAllStories,
  };
  const render = (
    kind: keyof typeof components,
    layout = 'masonry',
    overrides: Record<string, unknown> = {},
  ) => {
    const Component = components[kind];
    refIndex = 0;
    effects.length = 0;
    const html = renderToStaticMarkup(
      <Component
        scope={{ viewerId: 'viewer', language: 'ko' }}
        symbol="BTC"
        range={{ from: null, to: null }}
        layout={layout}
        reload={() => {}}
        {...overrides}
      />,
    );
    for (const effect of effects) effect();
    return html;
  };
  return {
    sentinels,
    masonry,
    buttons,
    nextCalls,
    posts,
    news,
    mixed,
    render,
    restarts: () => restarts,
  };
}

for (const kind of ['posts', 'news', 'all'] as const) {
  for (const layout of ['masonry', 'list']) {
    it(`preloads market ${kind} ${layout} through the same virtualized boundary and cache scope`, () => {
      const test = fixture();
      test.render(kind, layout);
      const sentinel = test.sentinels.at(-1)!;
      assert.equal(sentinel.enabled, true);
      assert.equal(sentinel.viewportMultiplier, layout === 'masonry' ? 2 : 1.5);
      assert.equal(sentinel.loadedPageCount, 1);
      assert.equal(sentinel.itemCount, kind === 'all' ? 2 : 1);
      assert.equal(sentinel.boundaryRef, test.masonry[0].virtualizerRef);
      assert.match(sentinel.scopeKey, /BTC/);
      assert.match(sentinel.scopeKey, /viewer/);
      assert.equal(typeof sentinel.progressKey, 'string');
      assert.equal(test.buttons[0].disabled, false);
    });
  }

  it(`stops automatic market ${kind} loads on errors or active requests, retaining its manual action`, () => {
    for (const state of [{ isError: true }, { isFetching: true }]) {
      const test = fixture();
      Object.assign(
        kind === 'all' ? test.mixed : kind === 'news' ? test.news : test.posts,
        state,
      );
      const html = test.render(kind);
      assert.equal(test.sentinels[0].enabled, false);
      assert.match(html, /markets.loadMore/);
      assert.equal(test.buttons.at(-1)?.disabled, !!state.isFetching);
    }
  });
}

it('requests one mixed page with cancellation disabled and reports its fetch failure', async () => {
  const test = fixture();
  test.mixed.fetchNextPage = async (options) => {
    test.nextCalls.push({ kind: 'mixed', ...options });
    return { isError: true };
  };
  test.render('all');
  const result = await test.sentinels[0].loadMore();
  assert.deepEqual(test.nextCalls, [{ kind: 'mixed', cancelRefetch: false }]);
  assert.deepEqual(result, { isError: true });
});

it('keeps asset and date-filter preloading scopes independent', () => {
  const test = fixture();
  test.render('all');
  test.render('all', 'masonry', { symbol: 'ETH' });
  test.render('all', 'masonry', { range: { from: 1, to: 2 } });
  assert.equal(new Set(test.sentinels.map((entry) => entry.scopeKey)).size, 3);
});

it('renders server page order directly and appends the next mixed page atomically', () => {
  const test = fixture();
  test.render('all');
  assert.deepEqual(
    test.masonry[0].items.map((story: { id: string }) => story.id),
    ['news:news-1', 'post:post-1'],
  );
  test.mixed.isFetching = true;
  test.mixed.isFetchingNextPage = true;
  test.render('all');
  assert.equal(test.sentinels.at(-1)?.enabled, false);
  assert.equal(test.masonry.at(-1)?.items.length, 2);
  test.mixed.data.pages.push({
    ...test.mixed.data.pages[0],
    items: [
      {
        id: 'post:post-2',
        kind: 'post',
        post: { id: 'post-2', publishedAt: '2026-10-20T11:30:00Z' },
      },
    ],
  });
  test.mixed.isFetching = false;
  test.mixed.isFetchingNextPage = false;
  test.render('all');
  assert.deepEqual(
    test.masonry.at(-1)?.items.map((story: { id: string }) => story.id),
    ['news:news-1', 'post:post-1', 'post:post-2'],
  );
  assert.equal(test.sentinels.at(-1)?.loadedPageCount, 2);
});

it('keeps expired snapshot cards visible and waits for an explicit head reload', () => {
  const test = fixture();
  test.mixed.error = new ResourceError(409) as never;
  test.mixed.isError = true;
  const html = test.render('all');
  assert.equal(test.masonry[0].items.length, 2);
  assert.equal(test.sentinels[0].enabled, false);
  assert.doesNotMatch(html, /markets.loadMore|loading/);
  assert.equal(test.restarts(), 0);
  test.buttons[0].retry();
  assert.equal(test.restarts(), 1);
});

it('stops automatic empty mixed-page continuation while preserving the manual action', async () => {
  const test = fixture();
  const gate = new ListPrefetchGate();
  test.render('all');
  gate.update(test.sentinels[0]);
  const ticket = gate.request()!;
  assert.ok(ticket);
  test.mixed.data.pages.push({
    ...test.mixed.data.pages[0],
    items: [],
    nextCursor: 'another',
  });
  test.render('all');
  gate.update(test.sentinels.at(-1)!);
  gate.settle(ticket, false);
  assert.equal(gate.request(), null);
  await test.sentinels.at(-1)!.loadMore();
  assert.deepEqual(test.nextCalls, [{ kind: 'mixed', cancelRefetch: false }]);
});

it('does not treat post-resource cache updates as mixed pagination progress', () => {
  const test = fixture();
  test.render('all');
  const progress = test.sentinels[0].progressKey;
  test.mixed.dataUpdatedAt++;
  test.render('all');
  assert.equal(test.sentinels.at(-1)?.progressKey, progress);
});

it('restores geometry for the same mixed snapshot and resets it for an explicit new head', () => {
  const test = fixture();
  test.render('all', 'masonry');
  const original = test.masonry.at(-1)!.cacheKey;
  test.render('all', 'list');
  test.render('all', 'masonry');
  assert.equal(test.masonry.at(-1)!.cacheKey, original);
  test.mixed.data.pages[0].snapshotId = 'snapshot-2';
  test.render('all', 'masonry');
  assert.notEqual(test.masonry.at(-1)!.cacheKey, original);
  assert.match(test.masonry.at(-1)!.cacheKey, /snapshot-2/);
});
