import assert from 'node:assert/strict';
import { it } from 'node:test';

import { readOutletFilters } from '~/lib/outlet/outlet-query';

import {
  loadOutletListing,
  outletApiEndpoint,
  parseOutletListing,
} from './outlet-api.service';

const filters = readOutletFilters(new URLSearchParams());
const payload = () => ({
  viewerId: 'viewer',
  cursor: null,
  items: [
    {
      id: 'paywall',
      salesCount: 2,
      rankingCount: 1,
      post: { id: 'post', title: 'Public title', lang: 'KO' },
      author: { id: 'author', handle: 'author', name: 'Author', avatarUrl: null },
      publishedAt: '2026-11-11T00:00:00.000Z',
      section: {
        id: 'paywall',
        key: 'section-a',
        title: 'Public section',
        description: 'Public description',
        thumbnailUrl: null,
        preview: {
          version: 2,
          items: [{ type: 'paragraph', size: 2, text: 'PRIVATE BODY' }],
          density: 'short',
          truncated: false,
        },
        priceDisplay: '12',
        priceAtomic: '12000000000000000000',
        tokenSymbol: 'BOUT',
        network: 'GIWA_SEPOLIA',
        saleEndsAt: null,
        isPurchased: true,
        canRead: true,
        purchasedAt: '2026-11-11T01:00:00.000Z',
        status: 'selling',
        document: { secret: 'PRIVATE BODY' },
        contentText: 'PRIVATE BODY',
      },
    },
  ],
});

it('only forwards the authenticated signed session to a fixed origin and allowlisted endpoint', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(payload()));
  const listing = await loadOutletListing({
    request: new Request('https://attacker.invalid/en/outlet?target=evil', {
      headers: { Cookie: 'user=signed-user; secret=private; language=signed-ko' },
    }),
    viewerId: 'viewer',
    library: false,
    filters,
  });
  const [endpoint, options] = fetch.mock.calls[0].arguments as [URL, RequestInit];
  assert.equal(endpoint.origin, 'http://localhost:3000');
  assert.equal(endpoint.pathname, '/api/outlet/items');
  assert.equal(new Headers(options.headers).get('cookie'), 'user=signed-user');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.equal(listing.items[0].section.title, 'Public section');
  assert.ok(!JSON.stringify(listing).includes('PRIVATE BODY'));
});

it('does not request guest libraries or pass stale cookies into the public listing', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ items: [], cursor: null, viewerId: null }),
  );
  const args = {
    request: new Request('https://boutlet.test/outlet', {
      headers: { Cookie: 'user=stale' },
    }),
    viewerId: null,
    library: true,
    filters,
  };
  assert.deepEqual(await loadOutletListing(args), { items: [], cursor: null });
  assert.equal(fetch.mock.calls.length, 0);
  await loadOutletListing({ ...args, library: false });
  assert.equal(
    new Headers(fetch.mock.calls[0].arguments[1].headers).has('cookie'),
    false,
  );
});

it('rejects viewer mismatches and unsafe upstream origins', () => {
  assert.throws(() => parseOutletListing(payload(), 'another-viewer'));
  for (const origin of [
    'http://remote.test',
    'https://name:secret@api.test',
    'https://api.test/path',
    'https://api.test/?q=x',
    'not-a-url',
  ]) {
    assert.throws(() =>
      outletApiEndpoint(
        { NODE_ENV: 'development', BOUTLET_PUBLIC_API_ORIGIN: origin },
        false,
      ),
    );
  }
  assert.equal(
    outletApiEndpoint({ NODE_ENV: 'production' }, true).href,
    'https://www.boutlet.io/api/outlet/library',
  );
});

it('strips all unavailable metadata and never allows unsafe image schemes', () => {
  const result = payload();
  result.items[0].post = null;
  const section = parseOutletListing(result, 'viewer').items[0].section;
  assert.equal(section.title, null);
  assert.equal(section.description, null);
  assert.equal(section.preview, null);
  assert.equal(section.canRead, false);
  assert.equal(section.key, '');
  const unsafe = payload();
  unsafe.items[0].section.thumbnailUrl = 'javascript:alert(1)';
  assert.throws(() => parseOutletListing(unsafe, 'viewer'));
});

it('keeps upstream errors private and uses retriable 503 for transport failure', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('database credentials', { status: 500 }),
  );
  const args = {
    request: new Request('https://boutlet.test/en/outlet'),
    viewerId: null,
    library: false,
    filters,
  };
  await assert.rejects(
    loadOutletListing(args),
    (e) => e instanceof Response && e.status === 503,
  );
  fetch.mock.mockImplementation(async () => {
    throw new Error('secret');
  });
  await assert.rejects(
    loadOutletListing(args),
    (e) => e instanceof Response && e.status === 503,
  );
});

it('only projects validated post localization summaries and keeps missing summaries source-only', () => {
  const input = payload();
  Object.assign(input.items[0].post, {
    localization: {
      sourceLocale: 'ko',
      availableLocales: ['ko', 'en'],
      secret: 'PRIVATE BODY',
    },
  });
  const result = parseOutletListing(input, 'viewer');
  assert.deepEqual(result.items[0].post?.localization, {
    sourceLocale: 'ko',
    availableLocales: ['ko', 'en'],
  });
  assert.ok(!JSON.stringify(result).includes('PRIVATE BODY'));
  assert.deepEqual(parseOutletListing(payload(), 'viewer').items[0].post?.localization, {
    sourceLocale: 'ko',
    availableLocales: ['ko'],
  });
  Object.assign(input.items[0].post, {
    localization: { sourceLocale: 'ko', availableLocales: ['../secret'] },
  });
  assert.throws(() => parseOutletListing(input, 'viewer'));
});

it('requires one product identity per paid section and validates aggregate counts', () => {
  const mismatch = payload();
  mismatch.items[0].id = 'another-product';
  assert.throws(() => parseOutletListing(mismatch, 'viewer'));
  for (const count of [-1, 0.1, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    const invalid = payload();
    invalid.items[0].salesCount = count;
    assert.throws(() => parseOutletListing(invalid, 'viewer'));
  }
  const result = parseOutletListing(payload(), 'viewer').items[0];
  assert.equal(result.id, result.section.id);
  assert.equal(result.salesCount, 2);
  assert.equal(result.rankingCount, 1);
});
