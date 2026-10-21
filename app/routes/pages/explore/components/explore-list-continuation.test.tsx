import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { it } from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const requirePackage = createRequire(import.meta.url);
class ScopeError extends Error {}
class SnapshotError extends Error {}

type Query = {
  data: { pages: unknown[] };
  hasNextPage: boolean;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  error?: Error;
  fetchNextPage: (options: { cancelRefetch: boolean }) => Promise<void>;
  refetch: () => Promise<void>;
};

function fixture() {
  const sentinels: {
    enabled: boolean;
    loadMore: () => Promise<void>;
    viewportMultiplier: number;
    scopeKey: string;
    loadedPageCount: number;
    itemCount: number;
    progressKey: string;
  }[] = [];
  const buttons: { disabled?: boolean; loading?: boolean; onClick: () => void }[] = [];
  const mocks: Record<string, unknown> = {
    '@tanstack/react-query': { hashKey: JSON.stringify },
    '~/hooks/use-infinite-list-sentinel': {
      useInfiniteListSentinel: (options: (typeof sentinels)[number]) => {
        sentinels.push(options);
        return () => {};
      },
    },
    '~/lib/explore/explore-filters': {
      EXPLORE_AUTO_LOAD_LIMIT: 100,
      EXPLORE_ISSUES_LIMIT: 20,
    },
    '~/lib/posts/home-posts.api': {
      ListScopeChangedError: ScopeError,
      DiscoveryCursorExpiredError: SnapshotError,
    },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    '~/components/ui/primitives/button': {
      Button: ({
        children,
        onClick,
        disabled,
        loading,
      }: {
        children: ReactNode;
        onClick: () => void;
        disabled?: boolean;
        loading?: boolean;
      }) => {
        buttons.push({ disabled, loading, onClick });
        return (
          <button disabled={disabled} aria-busy={loading}>
            {children}
          </button>
        );
      },
    },
    '~/components/ui/primitives/skeleton': {
      Skeleton: () => <span data-slot="skeleton" />,
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./explore-list-continuation.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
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
  const { ExploreListContinuation } = module.exports;
  const nextCalls: { cancelRefetch: boolean }[] = [];
  let refetches = 0;
  let reloads = 0;
  const query: Query = {
    data: { pages: [{}] },
    hasNextPage: true,
    isPending: false,
    isFetching: false,
    isError: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    fetchNextPage: async (options) => {
      nextCalls.push(options);
    },
    refetch: async () => {
      refetches += 1;
    },
  };
  const element = (count: number, overrides: Partial<Query> = {}, active = true) => (
    <ExploreListContinuation
      query={{
        ...query,
        data: {
          pages: Array.from({ length: Math.max(1, Math.ceil(count / 20)) }, () => ({})),
        },
        ...overrides,
      }}
      itemCount={count}
      scopeKey="explore:issues:crypto:viewer-1"
      active={active}
      reload={() => {
        reloads += 1;
      }}
      errorMessage="Could not load posts"
      loadingLabel="Loading more posts"
      completeMessage="All posts loaded"
    />
  );
  return {
    sentinels,
    buttons,
    nextCalls,
    element,
    render: (count: number, overrides: Partial<Query> = {}, active = true) =>
      renderToStaticMarkup(element(count, overrides, active)),
    refetches: () => refetches,
    reloads: () => reloads,
  };
}

it('automatically loads after 20, 40, 60, and 80 rows, stopping at 100 and 120', async () => {
  for (const count of [20, 40, 60, 80, 100, 120]) {
    const test = fixture();
    test.render(count);
    assert.equal(
      test.sentinels[0].enabled,
      count < 100,
      `automatic state at ${count} rows`,
    );
    if (count < 100) {
      await test.sentinels[0].loadMore();
      assert.deepEqual(test.nextCalls, [{ cancelRefetch: false }]);
    }
  }
});

it('stops after five loaded pages even when deduplication or deletion leaves fewer than 100 rows', () => {
  const test = fixture();
  test.render(47, { data: { pages: [{}, {}, {}, {}, {}] } });
  assert.equal(test.sentinels[0].enabled, false);
  assert.match(
    test.render(47, { data: { pages: [{}, {}, {}, {}, {}] } }),
    /explore.morePosts/,
  );
});

it('does not automatically fetch hidden, pending, fetching, failed, or exhausted lists', () => {
  const scenarios: { query?: Partial<Query>; active?: boolean }[] = [
    { active: false },
    { query: { isPending: true } },
    { query: { isFetching: true } },
    { query: { isFetching: true, isFetchingNextPage: true } },
    { query: { isError: true } },
    { query: { hasNextPage: false } },
  ];
  for (const scenario of scenarios) {
    const test = fixture();
    test.render(20, scenario.query, scenario.active ?? true);
    assert.equal(test.sentinels[0].enabled, false, JSON.stringify(scenario));
    assert.equal(test.nextCalls.length, 0);
  }
});

it('keeps a manual button after the automatic limit and fetches without cancelling a refresh', () => {
  const test = fixture();
  assert.match(test.render(100), /explore.morePosts/);
  assert.equal(test.buttons[0].disabled, false);
  test.buttons[0].onClick();
  assert.deepEqual(test.nextCalls, [{ cancelRefetch: false }]);
  const refreshed = fixture();
  refreshed.render(100, { isFetching: true });
  assert.equal(refreshed.buttons[0].disabled, true);
});

it('shows fetching feedback and completion only after nonempty results are exhausted', () => {
  const loading = fixture().render(100, { isFetching: true, isFetchingNextPage: true });
  assert.match(loading, /role="status"/);
  assert.match(loading, /data-slot="skeleton"/);
  assert.match(loading, /Loading more posts/);
  assert.doesNotMatch(loading, /All posts loaded/);
  const done = fixture();
  const html = done.render(125, { hasNextPage: false });
  assert.match(html, /All posts loaded/);
  assert.doesNotMatch(html, /<button/);
  assert.equal(done.sentinels[0].enabled, false);
  assert.doesNotMatch(fixture().render(0, { hasNextPage: false }), /All posts loaded/);
});

it('retries a failed next page while preserving a distinct first-page retry', () => {
  const next = fixture();
  assert.match(
    next.render(40, { isError: true, isFetchNextPageError: true }),
    /role="alert"/,
  );
  next.buttons[0].onClick();
  assert.deepEqual(next.nextCalls, [{ cancelRefetch: false }]);
  assert.equal(next.refetches(), 0);
  const head = fixture();
  head.render(20, { isError: true });
  head.buttons[0].onClick();
  assert.equal(head.refetches(), 1);
  assert.equal(head.nextCalls.length, 0);
});

it('reloads the page for a viewer-scope error instead of fetching with stale credentials', () => {
  const test = fixture();
  test.render(20, {
    isError: true,
    isFetchNextPageError: true,
    error: new ScopeError('scope changed'),
  });
  test.buttons[0].onClick();
  assert.equal(test.reloads(), 1);
  assert.equal(test.refetches(), 0);
  assert.equal(test.nextCalls.length, 0);
});

it('keeps two lists independent when one reaches the limit before the other', async () => {
  const test = fixture();
  let firstLoads = 0;
  let secondLoads = 0;
  renderToStaticMarkup(
    <>
      {test.element(100, {
        fetchNextPage: async () => {
          firstLoads += 1;
        },
      })}
      {test.element(40, {
        fetchNextPage: async () => {
          secondLoads += 1;
        },
      })}
    </>,
  );
  assert.deepEqual(
    test.sentinels.map(({ enabled }) => enabled),
    [false, true],
  );
  await test.sentinels[1].loadMore();
  assert.deepEqual([firstLoads, secondLoads], [0, 1]);
  test.buttons[0].onClick();
  assert.deepEqual([firstLoads, secondLoads], [1, 1]);
});

it('restarts expired discovery snapshots from the head instead of retrying the expired next cursor', () => {
  const test = fixture();
  test.render(40, {
    isError: true,
    isFetchNextPageError: true,
    error: new SnapshotError(),
  });
  test.buttons[0].onClick();
  assert.equal(test.refetches(), 1);
  assert.equal(test.nextCalls.length, 0);
  assert.equal(test.reloads(), 0);
});

it('preloads ordinary Explore lists 1.5 viewports ahead with independent progress', () => {
  const test = fixture();
  test.render(40);
  const sentinel = test.sentinels[0];
  assert.equal(sentinel.viewportMultiplier, 1.5);
  assert.equal(sentinel.scopeKey, 'explore:issues:crypto:viewer-1');
  assert.equal(sentinel.loadedPageCount, 2);
  assert.equal(sentinel.itemCount, 40);
  assert.equal(typeof sentinel.progressKey, 'string');
});
