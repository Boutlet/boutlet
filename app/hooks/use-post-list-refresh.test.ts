import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it, type TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';

import { hashKey, InfiniteQueryObserver } from '@tanstack/react-query';
import ts from 'typescript';

import type { SafePost } from '~/common/types/data.types';
import { setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import { type PostListFilters, postListKey } from '~/lib/posts/post-list';
import {
  activatePostListRefresh,
  type PostListInitialPage,
} from '~/lib/posts/post-list-refresh';
import { createQueryClient } from '~/lib/query-client';

type Data = InfiniteListData<SafePost, HomePostsPage['resources']>;
const scope: HomePostsScope = { viewerId: 'viewer', language: 'en' };
const latest: PostListFilters = { orderBy: 'desc', limit: 20 };
const recommended: PostListFilters = { orderBy: 'weekly-engagement-desc', limit: 20 };

function page(id: string, fetchedAt: number): HomePostsPage {
  return {
    items: [{ id } as SafePost],
    fetchedAt,
    nextCursor: null,
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}

function response(id: string, fetchedAt: number) {
  const value = page(id, fetchedAt);
  return Response.json({
    items: value.items,
    cursor: value.nextCursor,
    ...value.resources,
    meta: { scope, fetchedAt },
  });
}

async function flush() {
  for (let index = 0; index < 5; index++)
    await new Promise<void>((resolve) => setImmediate(resolve));
}

/** Execute the actual hook with effect dependencies and cleanup, without a DOM. */
function harness(t: TestContext, clock = 1_000_000) {
  const client = createQueryClient();
  setListSession(client, scope);
  let time = clock;
  t.mock.method(Date, 'now', () => time);
  let locationKey = 'historical-location';
  let dependencies: unknown[] | undefined;
  let cleanup: (() => void) | undefined;
  const observe = (filters: PostListFilters) =>
    new InfiniteQueryObserver(client, {
      ...postListOptions(client, scope, filters),
      staleTime: Infinity,
    });
  let observer: ReturnType<typeof observe> | undefined;
  let unsubscribe: (() => void) | undefined;
  let observerKey: string | undefined;
  const code = ts.transpileModule(
    readFileSync(new URL('./use-post-list-refresh.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    },
  ).outputText;
  const exports = {} as {
    usePostListRefresh: (
      currentScope: HomePostsScope,
      filters: PostListFilters,
      initialPage?: PostListInitialPage,
      enabled?: boolean,
    ) => void;
  };
  const mocks: Record<string, unknown> = {
    '@tanstack/react-query': { useQueryClient: () => client },
    react: {
      useEffect: (effect: () => void | (() => void), next: unknown[]) => {
        if (
          dependencies?.length === next.length &&
          next.every((value, index) => Object.is(value, dependencies?.[index]))
        )
          return;
        cleanup?.();
        dependencies = next;
        cleanup = effect() || undefined;
      },
    },
    'react-router': { useLocation: () => ({ key: locationKey }) },
    '~/lib/posts/post-list-refresh': { activatePostListRefresh },
  };
  runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in mocks, `unexpected runtime dependency: ${name}`);
      return mocks[name];
    },
  });
  const unmount = () => {
    cleanup?.();
    cleanup = undefined;
    dependencies = undefined;
    unsubscribe?.();
    observer?.destroy();
    observer = undefined;
    observerKey = undefined;
  };
  t.after(() => {
    unmount();
    client.clear();
  });
  return {
    client,
    setTime: (value: number) => (time = value),
    seed: (filters: PostListFilters, fetchedAt: number) =>
      client.setQueryData<Data>(postListKey(scope, filters), {
        pages: [page('cached', fetchedAt)],
        pageParams: [null],
      }),
    render: (
      filters = latest,
      key = locationKey,
      initialPage?: PostListInitialPage,
      enabled = true,
    ) => {
      locationKey = key;
      const nextKey = hashKey(postListKey(scope, filters));
      if (observerKey !== nextKey) {
        unsubscribe?.();
        observer?.destroy();
        observer = observe(filters);
        unsubscribe = observer.subscribe(() => {});
        observerKey = nextKey;
      }
      exports.usePostListRefresh(scope, filters, initialPage, enabled);
    },
    replayEffect: () => {
      cleanup?.();
      cleanup = undefined;
      dependencies = undefined;
    },
    unmount,
  };
}

it('real screen unmount and POP to the same historical key reuse a fresh head', async (t) => {
  const view = harness(t);
  view.seed(latest, 1_000_000);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    assert.fail('fresh re-entry must not fetch'),
  );
  view.render();
  await flush();
  view.unmount();
  await flush();
  view.setTime(1_059_999);
  view.render(latest, 'historical-location');
  await flush();
  assert.equal(fetch.mock.callCount(), 0);
});

it('real screen unmount and POP to the same historical key refresh after 60 seconds', async (t) => {
  const view = harness(t);
  view.seed(latest, 1_000_000);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    response('new-head', 1_060_000),
  );
  view.render();
  await flush();
  view.unmount();
  await flush();
  view.setTime(1_060_000);
  view.render(latest, 'historical-location');
  await flush();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(
    view.client.getQueryData<Data>(postListKey(scope, latest))?.pages[0].items[0].id,
    'new-head',
  );
});

it('filter and navigation key changes check the destination head independently', async (t) => {
  const view = harness(t);
  view.seed(latest, 1_000_000);
  view.seed(recommended, 1);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    response('new-recommended', 1_000_000),
  );
  view.render(latest, 'visit-latest');
  await flush();
  assert.equal(fetch.mock.callCount(), 0);
  view.render(recommended, 'visit-recommended');
  await flush();
  assert.equal(fetch.mock.callCount(), 1);
  view.render(latest, 'return-latest');
  await flush();
  assert.equal(fetch.mock.callCount(), 1);
});

it('layout or equal filter-object renders do not create a new automatic refresh', async (t) => {
  const view = harness(t);
  view.seed(latest, 1_000_000);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    assert.fail('the same activation must not become polling'),
  );
  view.render();
  await flush();
  view.setTime(1_100_000);
  view.render();
  view.render({ ...latest });
  await flush();
  assert.equal(fetch.mock.callCount(), 0);
});

it('Strict Mode effect replay keeps a single head request', async (t) => {
  const view = harness(t);
  view.seed(latest, 1);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    response('once', 1_000_000),
  );
  view.render();
  view.replayEffect();
  view.render();
  await flush();
  assert.equal(fetch.mock.callCount(), 1);
});

it('a current loader head satisfies stale screen re-entry without another REST request', async (t) => {
  const view = harness(t);
  view.seed(latest, 1);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    assert.fail('loader head should serve the query refresh'),
  );
  view.render(latest, 'current-visit', Promise.resolve(page('loader-head', 1_000_000)));
  await flush();
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(
    view.client.getQueryData<Data>(postListKey(scope, latest))?.pages[0].items[0].id,
    'loader-head',
  );
});

it('rapid real unmount and re-entry restart a canceled head refresh', async (t) => {
  const view = harness(t);
  view.seed(latest, 1);
  let resolveFirst!: (value: Response) => void;
  const first = new Promise<Response>((resolve) => (resolveFirst = resolve));
  let requests = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    ++requests === 1 ? first : response('reentry-head', 1_000_000),
  );
  view.render();
  await flush();
  assert.equal(fetch.mock.callCount(), 1);
  view.unmount();
  view.render(latest, 'historical-location');
  await flush();
  // Even a late success for the canceled request must not replace the new visit.
  resolveFirst(response('canceled-head', 1_000_000));
  await flush();
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(
    view.client.getQueryData<Data>(postListKey(scope, latest))?.pages[0].items[0].id,
    'reentry-head',
  );
});
