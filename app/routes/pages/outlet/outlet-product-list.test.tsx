import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as queries from '@tanstack/react-query';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';

import * as button from '~/components/ui/primitives/button';
import { LIST_SCROLL_SNAPSHOT_TTL } from '~/lib/lists/list-scroll-snapshot';
import {
  type OutletLoaderData,
  type OutletProduct,
  outletProductKey,
} from '~/lib/outlet/outlet.types';
import * as outletList from '~/lib/outlet/outlet-list';
import { outletQueryParams } from '~/lib/outlet/outlet-query';

import { loadModule } from '../../../../tests/helpers/load-module';
import { outletCopy } from './outlet-copy';

const { OutletProductList } = loadModule<typeof import('./outlet-product-list')>(
  new URL('./outlet-product-list.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    react: React,
    '@tanstack/react-query': queries,
    'react-router': { ...router, useRevalidator: () => ({ state: 'idle' }) },
    '~/components/ui/primitives/button': button,
    '~/hooks/use-infinite-list-sentinel': {
      useInfiniteListSentinel: () => ({ current: null }),
    },
    '~/hooks/use-list-scroll-restoration': {
      useListScrollRestoration: () => ({ current: null }),
    },
    '~/lib/lists/list-scroll-snapshot': { LIST_SCROLL_SNAPSHOT_TTL },
    '~/lib/outlet/outlet-list': outletList,
    '~/lib/outlet/outlet.types': { outletProductKey },
    '~/lib/outlet/outlet-query': { outletQueryParams },
    './outlet-copy': { outletCopy },
    './outlet-card': {
      outletProductGridClassName: 'grid',
      OutletCard: ({
        product,
        viewerId,
      }: {
        product: OutletProduct;
        viewerId: string | null;
      }) => <article data-product={product.id} data-viewer={viewerId} />,
    },
  },
);

function fixture(language = 'en'): OutletLoaderData {
  return {
    scope: { viewerId: 'current-viewer', language },
    filters: { q: '', category: 'all', sort: 'latest', maxPrice: '', hideOwned: false },
    listing: { items: [], cursor: null },
  };
}

function render(data: OutletLoaderData, favorites = true, library = false) {
  const client = new queries.QueryClient();
  try {
    const html = renderToStaticMarkup(
      <queries.QueryClientProvider client={client}>
        <router.MemoryRouter>
          <OutletProductList data={data} favorites={favorites} library={library} />
        </router.MemoryRouter>
      </queries.QueryClientProvider>,
    );
    const keys = client
      .getQueryCache()
      .getAll()
      .map((query) => query.queryKey);
    return { html, keys };
  } finally {
    client.clear();
  }
}

test('empty favorites invite browsing the catalog in every supported language', () => {
  for (const language of ['en', 'ko', 'ja']) {
    const { html } = render(fixture(language));
    const copy = outletCopy(language);
    assert.ok(html.includes(copy.emptyFavorites));
    assert.ok(html.includes(copy.browseProducts));
    assert.match(html, /href="\/outlet"/);
    assert.doesNotMatch(html, /href="\/outlet\/favorites"/);
  }
});

test('filtered empty favorites clear filters within the same private view', () => {
  for (const filters of [
    { q: 'missing' },
    { category: 'crypto' as const },
    { type: 'service' as const },
  ]) {
    const data = fixture();
    data.filters = { ...data.filters, ...filters };
    const { html } = render(data);
    assert.ok(html.includes(outletCopy('en').emptyFavoritesFiltered));
    assert.ok(html.includes(outletCopy('en').reset));
    assert.match(html, /href="\/outlet\/favorites"/);
    assert.doesNotMatch(html, /Browse products/);
  }
});

test('favorites use their own query scope and pass the authenticated viewer to each card', () => {
  const data = fixture();
  data.listing.items = [{ id: 'saved-section' } as OutletProduct];
  const { html, keys } = render(data);
  assert.match(html, /data-product="saved-section" data-viewer="current-viewer"/);
  assert.equal(keys.length, 1);
  assert.equal(keys[0][2], 'favorites');
  assert.deepEqual(keys[0][3], data.scope);
});

test('empty purchased content keeps its existing library copy and filter reset target', () => {
  const { html } = render(fixture(), false, true);
  assert.ok(html.includes(outletCopy('en').emptyLibrary));
  assert.match(html, /href="\/outlet\/library"/);
});
