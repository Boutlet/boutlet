/// <reference types="node" />
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import {
  InfiniteQueryObserver,
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
} from '@tanstack/react-query';
import { type ReactNode, StrictMode } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import { getListSession, resetListSession } from '~/lib/lists/list-session';
import type { InfiniteListData, ListPage } from '~/lib/lists/types';
import {
  homePostsKey,
  type HomePostsPage,
  type HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { homePostsOptions } from '~/lib/posts/home-posts-cache';

import { StreamedInfiniteListBoundary } from './streamed-infinite-list-boundary';

type Item = { id: string; label: string };
type Page = ListPage<Item, Record<string, never>>;
const queryKey = ['lists', 'test', 'streamed'] as const;
const page = (label: string): Page => ({
  items: [{ id: label, label }],
  nextCursor: null,
  resources: {},
  fetchedAt: Date.now(),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

function stream(node: ReactNode) {
  const shell = deferred<void>();
  const complete = deferred<string>();
  const firstChunk = deferred<void>();
  const output = new PassThrough();
  let markup = '';
  output.on('data', (chunk) => {
    markup += chunk.toString();
    firstChunk.resolve();
  });
  output.on('end', () => {
    clearTimeout(deadline);
    complete.resolve(markup);
  });
  output.on('error', complete.reject);
  const renderer = renderToPipeableStream(
    <html lang="ko">
      <head>
        <title>List stream test</title>
      </head>
      <body>{node}</body>
    </html>,
    {
      onShellReady() {
        renderer.pipe(output);
        shell.resolve();
      },
      onShellError(error) {
        shell.reject(error);
        complete.reject(error);
      },
      onError() {
        /* Await displays the supplied error element. */
      },
    },
  );
  const deadline = setTimeout(() => renderer.abort(), 2000);
  return {
    firstChunk: firstChunk.promise,
    shell: shell.promise,
    complete: complete.promise,
    markup: () => markup,
    abort: renderer.abort,
  };
}

function renderList(
  client: QueryClient,
  initialPage: Promise<Page>,
  generation?: number,
  staleElement?: ReactNode,
) {
  let fetches = 0;
  const options = createInfiniteListOptions<Item, Record<string, never>>({
    queryKey,
    fetchPage: async () => {
      fetches += 1;
      throw new Error('The initial stream must own the first request');
    },
  });
  function Items() {
    const result = useInfiniteQuery(options);
    const items = result.data?.pages.flatMap((part) => part.items) ?? [];
    return (
      <div data-result="items">
        {items.length
          ? items.map((item) => <span key={item.id}>{item.label}</span>)
          : 'EMPTY_LIST'}
      </div>
    );
  }
  const result = stream(
    <StrictMode>
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <StreamedInfiniteListBoundary
            queryKey={queryKey}
            page={initialPage}
            generation={generation}
            fallback={<p>WAITING_FOR_LIST</p>}
            errorElement={<p>INITIAL_LIST_ERROR</p>}
            staleElement={staleElement}
          >
            <Items />
          </StreamedInfiniteListBoundary>
        </QueryClientProvider>
      </MemoryRouter>
    </StrictMode>,
  );
  return { ...result, fetches: () => fetches };
}

describe('streamed infinite list server rendering', () => {
  it(
    'streams the shell before data, then renders the first page without another request',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      await result.firstChunk;
      assert.match(result.markup(), /WAITING_FOR_LIST/);
      assert.doesNotMatch(result.markup(), /FIRST_PAGE_ITEM/);
      assert.equal(client.getQueryData(queryKey), undefined);
      initial.resolve(page('FIRST_PAGE_ITEM'));
      const html = await result.complete;
      assert.match(html, /FIRST_PAGE_ITEM/);
      assert.equal(result.fetches(), 0);
      assert.equal(
        client.getQueryData<InfiniteListData<Item, Record<string, never>>>(queryKey)
          ?.pages.length,
        1,
      );
    },
  );

  it(
    'renders a rejected initial stream as an error without creating an empty success cache',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      initial.reject(new Error('initial request failed'));
      assert.match(await result.complete, /INITIAL_LIST_ERROR/);
      assert.equal(client.getQueryData(queryKey), undefined);
      assert.equal(result.fetches(), 0);
    },
  );

  it('treats an empty resolved page as success', { timeout: 3000 }, async (t) => {
    const client = new QueryClient();
    const result = renderList(client, Promise.resolve({ ...page('unused'), items: [] }));
    t.after(() => {
      result.abort();
      client.clear();
    });
    assert.match(await result.complete, /EMPTY_LIST/);
    assert.doesNotMatch(await result.complete, /INITIAL_LIST_ERROR/);
    assert.equal(result.fetches(), 0);
  });

  it(
    'never replaces an existing multi-page cache with a delayed initial snapshot',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const existing = {
        pages: [page('KEPT_FIRST_PAGE'), page('KEPT_SECOND_PAGE')],
        pageParams: [null, 'cursor-2'],
      };
      client.setQueryData(queryKey, existing);
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      initial.resolve(page('STALE_INITIAL_PAGE'));
      const html = await result.complete;
      assert.match(html, /KEPT_SECOND_PAGE/);
      assert.doesNotMatch(html, /STALE_INITIAL_PAGE/);
      assert.equal(client.getQueryData(queryKey), existing);
    },
  );

  it(
    'keeps simultaneous SSR users isolated even when their query keys match',
    { timeout: 3000 },
    async (t) => {
      const firstClient = new QueryClient();
      const secondClient = new QueryClient();
      const first = renderList(firstClient, Promise.resolve(page('ALICE_PRIVATE_ITEM')));
      const second = renderList(secondClient, Promise.resolve(page('BOB_PRIVATE_ITEM')));
      t.after(() => {
        first.abort();
        second.abort();
        firstClient.clear();
        secondClient.clear();
      });
      const [firstHtml, secondHtml] = await Promise.all([
        first.complete,
        second.complete,
      ]);
      assert.match(firstHtml, /ALICE_PRIVATE_ITEM/);
      assert.doesNotMatch(firstHtml, /BOB_PRIVATE_ITEM/);
      assert.match(secondHtml, /BOB_PRIVATE_ITEM/);
      assert.doesNotMatch(secondHtml, /ALICE_PRIVATE_ITEM/);
    },
  );

  it(
    'rejects a stream completing after its authentication generation was reset',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const generation = getListSession(client).generation;
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise, generation);
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      resetListSession(client);
      initial.resolve(page('STALE_USER_ITEM'));
      const html = await result.complete;
      assert.match(html, /INITIAL_LIST_ERROR/);
      assert.doesNotMatch(html, /STALE_USER_ITEM/);
      assert.equal(client.getQueryData(queryKey), undefined);
    },
  );
  it(
    'renders cached pages even while an obsolete initial Promise remains pending',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      client.setQueryData(queryKey, {
        pages: [page('CACHED_LIST_READY')],
        pageParams: [null],
      });
      const result = renderList(client, deferred<Page>().promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      const html = await result.complete;
      assert.match(html, /CACHED_LIST_READY/);
      assert.doesNotMatch(html, /WAITING_FOR_LIST/);
      assert.equal(result.fetches(), 0);
    },
  );

  it(
    'captures the initial document generation even when the loader supplies no epoch',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      resetListSession(client);
      initial.resolve(page('STALE_DOCUMENT_USER_ITEM'));
      const html = await result.complete;
      assert.match(html, /INITIAL_LIST_ERROR/);
      assert.doesNotMatch(html, /STALE_DOCUMENT_USER_ITEM/);
      assert.equal(client.getQueryData(queryKey), undefined);
    },
  );
  it(
    'observes a redundant initial stream rejection while keeping cached data rendered',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const existing = {
        pages: [page('STILL_CACHED_AFTER_REJECTION')],
        pageParams: [null],
      };
      client.setQueryData(queryKey, existing);
      const initial = deferred<Page>();
      const result = renderList(client, initial.promise);
      t.after(() => {
        result.abort();
        client.clear();
      });
      const html = await result.complete;
      initial.reject(new Error('obsolete initial stream failed'));
      await setImmediate();
      assert.match(html, /STILL_CACHED_AFTER_REJECTION/);
      assert.doesNotMatch(html, /INITIAL_LIST_ERROR/);
      assert.equal(client.getQueryData(queryKey), existing);
    },
  );

  it(
    'uses the stale-session fallback before a cache hit from another generation',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const oldGeneration = getListSession(client).generation;
      resetListSession(client, false);
      const current = { pages: [page('CURRENT_GENERATION_ITEM')], pageParams: [null] };
      client.setQueryData(queryKey, current);
      const result = renderList(
        client,
        deferred<Page>().promise,
        oldGeneration,
        <p>RELOAD_SESSION</p>,
      );
      t.after(() => {
        result.abort();
        client.clear();
      });
      const html = await result.complete;
      assert.match(html, /RELOAD_SESSION/);
      assert.doesNotMatch(html, /INITIAL_LIST_ERROR|CURRENT_GENERATION_ITEM/);
      assert.equal(client.getQueryData(queryKey), current);
      assert.equal(result.fetches(), 0);
    },
  );

  it(
    'uses the distinct stale-session fallback when a late Seed meets a newer cached generation',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const initial = deferred<Page>();
      const result = renderList(
        client,
        initial.promise,
        getListSession(client).generation,
        <p>RELOAD_SESSION</p>,
      );
      t.after(() => {
        result.abort();
        client.clear();
      });
      await result.shell;
      resetListSession(client, false);
      const current = { pages: [page('CURRENT_GENERATION_ITEM')], pageParams: [null] };
      client.setQueryData(queryKey, current);
      initial.resolve(page('STALE_STREAM_ITEM'));
      const html = await result.complete;
      assert.match(html, /RELOAD_SESSION/);
      assert.doesNotMatch(
        html,
        /INITIAL_LIST_ERROR|STALE_STREAM_ITEM|CURRENT_GENERATION_ITEM/,
      );
      assert.equal(client.getQueryData(queryKey), current);
      assert.equal(result.fetches(), 0);
    },
  );

  it(
    'recovers a rejected initial Promise through an idle observer REST retry and the shared cache',
    { timeout: 3000 },
    async (t) => {
      const client = new QueryClient();
      const scope: HomePostsScope = { viewerId: null, language: 'ko', theme: 'dark' };
      const key = homePostsKey(scope);
      const initial = deferred<HomePostsPage>();
      const options = homePostsOptions(client, scope);
      const fetch = t.mock.method(
        globalThis,
        'fetch',
        async (input: string | URL | Request) => {
          const url = new URL(String(input), 'https://boutlet.example');
          assert.equal(url.pathname, '/api/posts');
          assert.equal(url.searchParams.get('cursor'), null);
          return Response.json({
            items: [{ id: 'REST_RECOVERED_ITEM' }],
            cursor: null,
            filesById: {},
            meta: { scope, fetchedAt: 123 },
          });
        },
      );
      function Items() {
        const query = useInfiniteQuery(options);
        return (
          <p>
            {query.data?.pages
              .flatMap((part) => part.items.map((item) => item.id))
              .join(',')}
          </p>
        );
      }
      const renderHome = () =>
        stream(
          <MemoryRouter>
            <QueryClientProvider client={client}>
              <StreamedInfiniteListBoundary
                queryKey={key}
                page={initial.promise}
                fallback={<p>WAITING_FOR_LIST</p>}
                errorElement={<p>REST_RETRY_AVAILABLE</p>}
              >
                <Items />
              </StreamedInfiniteListBoundary>
            </QueryClientProvider>
          </MemoryRouter>,
        );
      const failed = renderHome();
      t.after(() => {
        failed.abort();
        client.clear();
      });
      await failed.shell;
      initial.reject(new Error('initial stream failed'));
      assert.match(await failed.complete, /REST_RETRY_AVAILABLE/);
      assert.equal(client.getQueryData(key), undefined);
      assert.equal(fetch.mock.callCount(), 0);

      // HomePostsInitialError uses the same disabled observer options. Mounting it
      // must not fetch automatically; the explicit user retry fills InfiniteData.
      const observer = new InfiniteQueryObserver(client, { ...options, enabled: false });
      const unsubscribe = observer.subscribe(() => undefined);
      t.after(unsubscribe);
      assert.equal(fetch.mock.callCount(), 0);
      const retry = observer.refetch();
      assert.equal(observer.getCurrentResult().isFetching, true);
      const recovered = await retry;
      assert.equal(recovered.isSuccess, true);
      assert.deepEqual(recovered.data?.pageParams, [null]);
      assert.equal(recovered.data?.pages[0].items[0].id, 'REST_RECOVERED_ITEM');
      assert.equal(recovered.data?.pages[0].fetchedAt, 123);
      assert.equal(client.getQueryData(key), recovered.data);

      // The original loader Promise is still rejected. Cached data must take
      // precedence when React renders the boundary again after Query notification.
      const rendered = renderHome();
      t.after(rendered.abort);
      const html = await rendered.complete;
      assert.match(html, /REST_RECOVERED_ITEM/);
      assert.doesNotMatch(html, /REST_RETRY_AVAILABLE|WAITING_FOR_LIST/);
      assert.equal(fetch.mock.callCount(), 1);
    },
  );
});
