import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient } from '@tanstack/react-query';

import { resetListSession, setListSession } from '~/lib/lists/list-session';

import type { OutletListing, OutletProduct } from './outlet.types';
import {
  applyOutletFavorite,
  outletFavoriteKey,
  requestOutletFavorite,
  saveOutletFavorite,
} from './outlet-favorite';
import { outletInfiniteOptions, outletProducts, requestOutletPage } from './outlet-list';
import { readOutletFilters } from './outlet-query';

const product = (id: string): OutletProduct =>
  ({ id, isFavorite: true }) as OutletProduct;
const fixture = (viewerId = 'user') => ({
  scope: { viewerId, language: 'ko' },
  filters: readOutletFilters(new URLSearchParams()),
  listing: { items: [product('one'), product('two')], cursor: 'next' },
});
test('favorite removal updates own catalog and removes only that paid section from saved pages', () => {
  const client = new QueryClient();
  try {
    const own = outletInfiniteOptions(fixture(), false, null);
    const saved = outletInfiniteOptions(fixture(), false, null, true);
    const other = outletInfiniteOptions(fixture('other'), false, null, true);
    for (const opt of [own, saved, other])
      client.setQueryData(opt.queryKey, opt.initialData);
    applyOutletFavorite(client, 'user', 'one', false);
    const items = (key: readonly unknown[]) =>
      client.getQueryData<{ pages: OutletListing[] }>(key)!.pages[0].items;
    assert.equal(items(own.queryKey)[0].isFavorite, false);
    assert.deepEqual(
      items(saved.queryKey).map((item) => item.id),
      ['two'],
    );
    assert.equal(items(other.queryKey)[0].isFavorite, true);
  } finally {
    client.clear();
  }
});
test('favorite resource is separate from catalog and library and includes authenticated scope', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(fixture()));
  await requestOutletPage(fixture(), false, 'next', new AbortController().signal, true);
  assert.match(
    String(fetch.mock.calls[0].arguments[0]),
    /^\/resources\/outlet\/favorites\?/,
  );
});
test('explicit set request validates viewer, section and resulting state', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ viewerId: 'user', paywallId: 'one', isFavorite: true }),
  );
  assert.equal(await requestOutletFavorite('one', true, 'user'), true);
  const options = fetch.mock.calls[0].arguments[1] as RequestInit;
  assert.equal(options.method, 'POST');
  assert.deepEqual(JSON.parse(String(options.body)), {
    paywallId: 'one',
    isFavorite: true,
  });
  fetch.mock.mockImplementation(async () =>
    Response.json({ viewerId: 'other', paywallId: 'one', isFavorite: true }),
  );
  await assert.rejects(requestOutletFavorite('one', true, 'user'));
});
test('saving updates the favorite state before the response, rolls back on failure and prevents duplicate writes', async (t) => {
  const client = new QueryClient();
  let finish!: (response: Response) => void;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  try {
    const first = saveOutletFavorite(client, 'user', 'one', false);
    assert.deepEqual(client.getQueryData(outletFavoriteKey('user', 'one', 0)), {
      isFavorite: true,
      pending: true,
      error: false,
    });
    await saveOutletFavorite(client, 'user', 'one', false);
    assert.equal(fetch.mock.calls.length, 1);
    finish(new Response('failed', { status: 503 }));
    await assert.rejects(first);
    assert.deepEqual(client.getQueryData(outletFavoriteKey('user', 'one', 0)), {
      isFavorite: false,
      pending: false,
      error: true,
    });
  } finally {
    client.clear();
  }
});
test('removing updates the favorite state immediately and keeps the card available when the request fails', async (t) => {
  const client = new QueryClient();
  let finish!: (response: Response) => void;
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  try {
    const saved = outletInfiniteOptions(fixture(), false, null, true);
    client.setQueryData(saved.queryKey, saved.initialData);
    const pending = saveOutletFavorite(client, 'user', 'one', true);
    assert.equal(
      client.getQueryData<{ isFavorite: boolean }>(outletFavoriteKey('user', 'one', 0))
        ?.isFavorite,
      false,
    );
    finish(new Response('failed', { status: 503 }));
    await assert.rejects(pending);
    assert.deepEqual(client.getQueryData(outletFavoriteKey('user', 'one', 0)), {
      isFavorite: true,
      pending: false,
      error: true,
    });
    assert.deepEqual(client.getQueryData(saved.queryKey), saved.initialData);
  } finally {
    client.clear();
  }
});
test('successful optimistic changes commit lists and allow the next toggle', async (t) => {
  const client = new QueryClient();
  let finish!: (response: Response) => void;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  try {
    const saved = outletInfiniteOptions(fixture(), false, null, true);
    client.setQueryData(saved.queryKey, saved.initialData);
    const removed = saveOutletFavorite(client, 'user', 'one', true);
    assert.equal(
      client.getQueryData<{ isFavorite: boolean }>(outletFavoriteKey('user', 'one', 0))
        ?.isFavorite,
      false,
    );
    finish(Response.json({ viewerId: 'user', paywallId: 'one', isFavorite: false }));
    await removed;
    assert.deepEqual(
      client
        .getQueryData<{ pages: OutletListing[] }>(saved.queryKey)!
        .pages[0].items.map((item) => item.id),
      ['two'],
    );
    const restored = saveOutletFavorite(client, 'user', 'one', true);
    assert.equal(
      client.getQueryData<{ isFavorite: boolean }>(outletFavoriteKey('user', 'one', 0))
        ?.isFavorite,
      true,
    );
    assert.deepEqual(
      JSON.parse(String((fetch.mock.calls[1].arguments[1] as RequestInit).body)),
      { paywallId: 'one', isFavorite: true },
    );
    finish(Response.json({ viewerId: 'user', paywallId: 'one', isFavorite: true }));
    await restored;
    assert.deepEqual(client.getQueryData(outletFavoriteKey('user', 'one', 0)), {
      isFavorite: true,
      pending: false,
      error: false,
    });
  } finally {
    client.clear();
  }
});
test('response after account change cannot write favorite state or list membership', async (t) => {
  const client = new QueryClient();
  let finish!: (response: Response) => void;
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  try {
    setListSession(client, { viewerId: 'user', language: 'ko' });
    const pending = saveOutletFavorite(client, 'user', 'one', false);
    const beforeSwitch = client.getQueryData(outletFavoriteKey('user', 'one', 0));
    resetListSession(client, false);
    setListSession(client, { viewerId: 'other', language: 'ko' });
    finish(Response.json({ viewerId: 'user', paywallId: 'one', isFavorite: true }));
    await pending;
    assert.equal(client.getQueryData(outletFavoriteKey('other', 'one', 1)), undefined);
    assert.deepEqual(
      client.getQueryData(outletFavoriteKey('user', 'one', 0)),
      beforeSwitch,
    );
  } finally {
    client.clear();
  }
});

test('service and section with the same id paginate and save independently', async (t) => {
  const client = new QueryClient();
  const service = { ...product('one'), kind: 'service' } as OutletProduct;
  const listing = { items: [service, product('one')], cursor: null };
  assert.equal(outletProducts([listing, listing]).length, 2);
  const saved = outletInfiniteOptions({ ...fixture(), listing }, false, null, true);
  const response = { serviceId: 'one', viewerId: 'user', isFavorite: false };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  try {
    client.setQueryData(saved.queryKey, saved.initialData);
    await saveOutletFavorite(client, 'user', 'one', true, 'service');
    const options = fetch.mock.calls[0].arguments[1] as RequestInit;
    assert.deepEqual(JSON.parse(String(options.body)), {
      serviceId: 'one',
      isFavorite: false,
    });
    const items = client.getQueryData<{ pages: OutletListing[] }>(saved.queryKey)!
      .pages[0].items;
    assert.deepEqual(items, [product('one')]);
    assert.equal(client.getQueryData(outletFavoriteKey('user', 'one', 0)), undefined);
  } finally {
    client.clear();
  }
});
