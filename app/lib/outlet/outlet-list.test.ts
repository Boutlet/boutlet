import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';

import type { OutletLoaderData, OutletProduct } from './outlet.types';
import {
  outletNextCursor,
  outletProducts,
  OutletResourceError,
  requestOutletPage,
} from './outlet-list';
import { readOutletFilters } from './outlet-query';

const data: OutletLoaderData = {
  scope: { viewerId: 'viewer', language: 'ko' },
  filters: readOutletFilters(new URLSearchParams('category=crypto&sort=sales&q=guide')),
  listing: { items: [], cursor: null },
};
test('deduplicates by paid section, retaining separate products in the same post', () => {
  const first = { id: 'section-a', post: { id: 'post' } } as OutletProduct;
  const second = { id: 'section-b', post: { id: 'post' } } as OutletProduct;
  assert.deepEqual(
    outletProducts([
      { items: [first], cursor: 'next' },
      { items: [first, second], cursor: null },
    ]).map((item) => item.id),
    ['section-a', 'section-b'],
  );
});
test('continues empty eligible pages and stops repeating cursors', () => {
  assert.equal(outletNextCursor({ items: [], cursor: 'next' }, [null]), 'next');
  assert.equal(
    outletNextCursor({ items: [], cursor: 'next' }, [null, 'next']),
    undefined,
  );
});
test('requests same-origin pages with filters, language, session and cancellation', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(data));
  const signal = new AbortController().signal;
  await requestOutletPage(data, false, 'next', signal);
  const [path, options] = fetch.mock.calls[0].arguments as [string, RequestInit];
  assert.match(path, /^\/resources\/outlet\/items\?/);
  const params = new URL(path, 'https://boutlet.test').searchParams;
  assert.equal(params.get('sort'), 'sales');
  assert.equal(params.get('cursor'), 'next');
  assert.equal(params.get('q'), 'guide');
  assert.equal(params.get('category'), 'crypto');
  assert.equal(options.credentials, 'include');
  assert.equal(options.cache, 'no-store');
  assert.equal(new Headers(options.headers).get(UI_LANGUAGE_HEADER), 'ko');
  assert.equal(options.signal, signal);
});
test('rejects switched viewer/language and exposes expired cursors as restartable status', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...data, scope: { ...data.scope, viewerId: 'another' } }),
  );
  const request = () =>
    requestOutletPage(data, true, 'next', new AbortController().signal);
  await assert.rejects(
    request(),
    (error) => error instanceof OutletResourceError && error.status === 409,
  );
  fetch.mock.mockImplementation(async () =>
    Response.json({ ...data, scope: { ...data.scope, language: 'en' } }),
  );
  await assert.rejects(
    request(),
    (error) => error instanceof OutletResourceError && error.status === 409,
  );
  fetch.mock.mockImplementation(async () => new Response('expired', { status: 410 }));
  await assert.rejects(
    request(),
    (error) => error instanceof OutletResourceError && error.status === 410,
  );
});

test('refreshing retained pages starts from fresh loader data and follows only its new cursor chain', async (t) => {
  const { InfiniteQueryObserver, QueryClient } = await import('@tanstack/react-query');
  const { outletInfiniteOptions } = await import('./outlet-list');
  const product = (id: string) => ({ id }) as OutletProduct;
  const first = {
    ...data,
    listing: { items: [product('old-first')], cursor: 'old-next' },
  };
  const fetch = t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL) => {
    const cursor = new URL(String(url), 'https://boutlet.test').searchParams.get(
      'cursor',
    );
    return Response.json({
      ...data,
      listing: {
        items: [product(cursor === 'old-next' ? 'old-second' : 'fresh-second')],
        cursor: null,
      },
    });
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const observer = new InfiniteQueryObserver(
    client,
    outletInfiniteOptions(first, false, null),
  );
  const unsubscribe = observer.subscribe(() => undefined);
  try {
    await observer.fetchNextPage();
    assert.equal(observer.getCurrentResult().data?.pages.length, 2);
    const fresh = {
      ...data,
      listing: { items: [product('fresh-first')], cursor: 'fresh-next' },
    };
    observer.setOptions(outletInfiniteOptions(fresh, false, null));
    await observer.refetch();
    assert.deepEqual(
      observer
        .getCurrentResult()
        .data?.pages.flatMap((page) => page.items.map((item) => item.id)),
      ['fresh-first', 'fresh-second'],
    );
    assert.equal(fetch.mock.calls.length, 2);
    assert.match(String(fetch.mock.calls[1].arguments[0]), /cursor=fresh-next/);
    assert.deepEqual(observer.getCurrentResult().data?.pageParams, [null, 'fresh-next']);
  } finally {
    unsubscribe();
    observer.destroy();
    client.clear();
  }
});
