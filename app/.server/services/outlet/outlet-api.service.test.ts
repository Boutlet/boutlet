import assert from 'node:assert/strict';
import { it } from 'node:test';

import { readOutletFilters } from '~/lib/outlet/outlet-query';

import {
  loadOutletListing,
  outletApiEndpoint,
  parseOutletListing,
  setOutletFavorite,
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

it('forwards only the signed session and resolved language and keeps the localized public text', async (t) => {
  const input = payload();
  const description = '説明'.repeat(2500);
  input.items[0].post.title = '公開記事';
  input.items[0].section.title = '有料セクション';
  input.items[0].section.description = description;
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(input));
  const listing = await loadOutletListing({
    request: new Request('https://attacker.invalid/en/outlet?target=evil', {
      headers: {
        Cookie: 'user=signed-user; secret=private; language=signed-ko',
        'Accept-Language': 'ko',
      },
    }),
    viewerId: 'viewer',
    language: 'ja' as const,
    library: false,
    filters,
  });
  const [endpoint, options] = fetch.mock.calls[0].arguments as [URL, RequestInit];
  assert.equal(endpoint.origin, 'http://localhost:3000');
  assert.equal(endpoint.pathname, '/api/outlet/items');
  assert.equal(new Headers(options.headers).get('cookie'), 'user=signed-user');
  assert.equal(new Headers(options.headers).get('Accept-Language'), 'ja');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.ok(listing.items[0].kind !== 'service');
  assert.equal(listing.items[0].post?.title, '公開記事');
  assert.equal(listing.items[0].section.title, '有料セクション');
  assert.equal(listing.items[0].section.description, description);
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
    language: 'ja' as const,
    library: true,
    filters,
  };
  assert.deepEqual(await loadOutletListing(args), { items: [], cursor: null });
  assert.deepEqual(
    await loadOutletListing({ ...args, library: false, favorites: true }),
    { items: [], cursor: null },
  );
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
  assert.equal(
    outletApiEndpoint({ NODE_ENV: 'production' }, false, true).href,
    'https://www.boutlet.io/api/outlet/favorites',
  );
});

it('strips all unavailable metadata and never allows unsafe image schemes', () => {
  const result = payload();
  result.items[0].post = null;
  const item = parseOutletListing(result, 'viewer').items[0];
  assert.ok(item.kind !== 'service');
  const { section } = item;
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
    language: 'ja' as const,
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
  assert.ok(result.items[0].kind !== 'service');
  assert.deepEqual(result.items[0].post?.localization, {
    sourceLocale: 'ko',
    availableLocales: ['ko', 'en'],
  });
  assert.ok(!JSON.stringify(result).includes('PRIVATE BODY'));
  const original = parseOutletListing(payload(), 'viewer').items[0];
  assert.ok(original.kind !== 'service');
  assert.deepEqual(original.post?.localization, {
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
  assert.ok(result.kind !== 'service');
  assert.equal(result.id, result.section.id);
  assert.equal(result.salesCount, 2);
  assert.equal(result.rankingCount, 1);
});

it('projects favorite state, defaults missing fields for rolling deployments and rejects guest leaks', () => {
  assert.equal(parseOutletListing(payload(), 'viewer').items[0].isFavorite, false);
  for (const isFavorite of [true, false]) {
    const input = payload();
    Object.assign(input.items[0], { isFavorite });
    assert.equal(parseOutletListing(input, 'viewer').items[0].isFavorite, isFavorite);
  }
  for (const isFavorite of [null, 1, 'true', {}, []]) {
    const input = payload();
    Object.assign(input.items[0], { isFavorite });
    assert.throws(() => parseOutletListing(input, 'viewer'));
  }
  const input = {
    ...payload(),
    viewerId: null,
    items: payload().items.map((item) => ({ ...item, isFavorite: true })),
  };
  assert.throws(() => parseOutletListing(input, null));
});

it('loads authenticated favorites from their fixed private endpoint', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(payload()));
  await loadOutletListing({
    request: new Request('https://boutlet.test/outlet/favorites', {
      headers: { Cookie: 'user=signed-user; secret=private' },
    }),
    viewerId: 'viewer',
    language: 'ja' as const,
    library: false,
    favorites: true,
    filters,
  });
  const [endpoint, options] = fetch.mock.calls[0].arguments as [URL, RequestInit];
  assert.equal(endpoint.pathname, '/api/outlet/favorites');
  assert.equal(new Headers(options.headers).get('cookie'), 'user=signed-user');
  assert.equal(new Headers(options.headers).get('Accept-Language'), 'ja');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.ok(options.signal instanceof AbortSignal);
  fetch.mock.mockImplementation(async () =>
    Response.json({ ...payload(), viewerId: 'other' }),
  );
  await assert.rejects(
    loadOutletListing({
      request: new Request('https://boutlet.test/outlet/favorites', {
        headers: { Cookie: 'user=signed-user' },
      }),
      viewerId: 'viewer',
      language: 'ja' as const,
      library: false,
      favorites: true,
      filters,
    }),
    (e) =>
      e instanceof Response &&
      e.status === 502 &&
      e.headers.get('X-Robots-Tag') === 'noindex, nofollow',
  );
});

const favoriteArgs = () => ({
  request: new Request('https://boutlet.test/resources/outlet/favorites', {
    method: 'POST',
    headers: {
      Cookie: 'user=signed-user; secret=private',
      Origin: 'https://boutlet.test',
      Authorization: 'Bearer never-forward',
      'X-Forwarded-Host': 'attacker.invalid',
    },
  }),
  viewerId: 'viewer',
  paywallId: 'paywall-one',
  isFavorite: true,
});
const favoritePayload = () => ({
  paywallId: 'paywall-one',
  isFavorite: true,
  viewerId: 'viewer',
});

it('writes explicit favorite state with only session credentials to the fixed Server endpoint', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...favoritePayload(),
      secret: 'PRIVATE BODY',
    }),
  );
  assert.deepEqual(await setOutletFavorite(favoriteArgs()), favoritePayload());
  const [endpoint, options] = fetch.mock.calls[0].arguments as [URL, RequestInit];
  assert.equal(endpoint.origin, 'http://localhost:3000');
  assert.equal(endpoint.pathname, '/api/outlet/favorites/paywall-one');
  assert.equal(options.method, 'PUT');
  assert.equal(options.body, JSON.stringify({ isFavorite: true }));
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.ok(options.signal instanceof AbortSignal);
  const headers = new Headers(options.headers);
  assert.equal(headers.get('Cookie'), 'user=signed-user');
  assert.equal(headers.get('Origin'), 'https://boutlet.test');
  assert.equal(headers.get('Content-Type'), 'application/json');
  assert.equal(headers.has('Authorization'), false);
  assert.equal(headers.has('X-Forwarded-Host'), false);
  fetch.mock.mockImplementation(async () =>
    Response.json({
      ...favoritePayload(),
      isFavorite: false,
    }),
  );
  assert.equal(
    (await setOutletFavorite({ ...favoriteArgs(), isFavorite: false })).isFavorite,
    false,
  );
});

it('rejects stale sessions and unsafe paid-section identities before sending mutations', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(favoritePayload()),
  );
  for (const viewerId of ['', 'viewer']) {
    await assert.rejects(
      setOutletFavorite({
        ...favoriteArgs(),
        viewerId,
        request: new Request('https://boutlet.test/resources/outlet/favorites'),
      }),
      (e) => e instanceof Response && e.status === 401,
    );
  }
  await assert.rejects(
    setOutletFavorite({
      ...favoriteArgs(),
      paywallId: '../other',
    }),
    (e) => e instanceof Response && e.status === 400,
  );
  assert.equal(fetch.mock.calls.length, 0);
});

it('verifies the mutation viewer, identity and resulting state before hydrating the response', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(favoritePayload()),
  );
  for (const value of [
    { ...favoritePayload(), viewerId: 'other' },
    { ...favoritePayload(), paywallId: 'other' },
    { ...favoritePayload(), isFavorite: false },
    { ...favoritePayload(), isFavorite: 'true' },
    { paywallId: 'paywall-one', isFavorite: true },
    null,
  ]) {
    fetch.mock.mockImplementation(async () => Response.json(value));
    await assert.rejects(
      setOutletFavorite(favoriteArgs()),
      (e) =>
        e instanceof Response &&
        e.status === 502 &&
        e.headers.get('Cache-Control') === 'private, no-store' &&
        e.headers.get('X-Robots-Tag') === 'noindex, nofollow',
    );
  }
});

it('keeps favorite failures private and does not leak upstream response bodies', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('secret', { status: 500 }),
  );
  for (const status of [400, 401, 403, 404, 409, 410, 429, 500]) {
    fetch.mock.mockImplementation(async () => new Response('secret', { status }));
    const error = await setOutletFavorite(favoriteArgs()).then(
      () => assert.fail('Expected private upstream failure'),
      (error: unknown) => error,
    );
    assert.ok(error instanceof Response);
    assert.equal(error.status, status === 500 ? 503 : status);
    assert.equal(error.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.equal(await error.text(), 'Outlet unavailable');
  }
  fetch.mock.mockImplementation(async () => {
    throw new Error('secret');
  });
  await assert.rejects(
    setOutletFavorite(favoriteArgs()),
    (e) =>
      e instanceof Response &&
      e.status === 503 &&
      e.headers.get('X-Robots-Tag') === 'noindex, nofollow',
  );
});

it('opts in to mixed pages and includes only public service metadata and viewer access', async (t) => {
  const service = {
    id: 'service-one',
    title: 'Report',
    description: 'Market data',
    thumbnail: { fileId: 'cover', url: 'https://media.test/cover.webp' },
    versionId: 'v1',
    planId: 'plan',
    priceDisplay: '1',
    priceAtomic: '1000000000000000000',
    tokenSymbol: 'BOUT',
    available: true,
    canUse: false,
    freeTrialCount: 2,
    isPurchased: true,
    orderId: 'order-1',
    viewerUsageCount: 2,
    totalSalesCount: 1240,
    providerUrl: 'PRIVATE',
  };
  const product = {
    kind: 'service',
    id: service.id,
    service,
    salesCount: 1,
    rankingCount: 1,
    author: {
      id: 'author',
      handle: 'seller',
      name: 'Seller',
      avatarUrl: 'https://media.test/avatar.webp',
    },
  };
  const input = {
    viewerId: 'viewer',
    items: [payload().items[0], product],
    cursor: null,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(input));
  const args = {
    viewerId: 'viewer',
    request: new Request('https://boutlet.test/outlet', {
      headers: { Cookie: 'user=signed' },
    }),
    filters,
    library: false,
    language: 'en' as const,
    servicesEnabled: true,
  };
  const listing = await loadOutletListing(args);
  assert.equal(
    new URL(String(fetch.mock.calls[0].arguments[0])).searchParams.get('type'),
    'all',
  );
  assert.deepEqual(
    listing.items.map((p) => p.kind),
    ['section', 'service'],
  );
  assert.ok(listing.items[1].kind === 'service');
  assert.equal(listing.items[1].service.planId, 'plan');
  assert.equal(listing.items[1].service.thumbnailUrl, 'https://media.test/cover.webp');
  assert.equal(listing.items[1].service.canUse, false);
  assert.equal(listing.items[1].service.freeTrialCount, 2);
  assert.equal(listing.items[1].service.viewerUsageCount, 2);
  assert.equal(listing.items[1].service.totalSalesCount, 1240);
  assert.equal(listing.items[1].author?.avatarUrl, 'https://media.test/avatar.webp');
  assert.ok(!JSON.stringify(listing).includes('PRIVATE'));
  service.available = false;
  const hidden = parseOutletListing(input, 'viewer').items[1];
  assert.ok(hidden.kind === 'service');
  assert.equal(hidden.service.title, null);
  assert.equal(hidden.service.thumbnailUrl, null);
  assert.equal(hidden.service.priceDisplay, '1');
  assert.equal(hidden.service.tokenSymbol, 'BOUT');
  assert.equal(hidden.service.orderId, 'order-1');
  assert.equal(hidden.service.viewerUsageCount, 2);
  assert.equal(hidden.service.totalSalesCount, null);
  assert.equal(hidden.service.freeTrialCount, 0);
  assert.equal(hidden.author, null);
  assert.throws(() => parseOutletListing({ ...input, viewerId: null }, null));
  assert.throws(
    () =>
      parseOutletListing(
        {
          viewerId: null,
          items: [
            {
              ...product,
              service: { ...service, isPurchased: false, orderId: null },
            },
          ],
        },
        null,
      ),
    /Invalid service usage counts/,
  );
  service.available = true;
  const publicService = {
    ...service,
    isPurchased: false,
    orderId: null,
    viewerUsageCount: 0,
    freeTrialCount: 4,
  };
  const parsePublic = (value: typeof publicService) =>
    parseOutletListing(
      { ...input, viewerId: null, items: [{ ...product, service: value }] },
      null,
    ).items[0];
  const guest = parsePublic(publicService);
  assert.ok(guest.kind === 'service');
  assert.equal(guest.service.freeTrialCount, 4);
  assert.throws(() => parsePublic({ ...publicService, freeTrialCount: -1 }));
  service.thumbnail.url = 'javascript:alert(1)';
  const invalidThumbnail = parseOutletListing(input, 'viewer').items[1];
  assert.ok(invalidThumbnail.kind === 'service');
  assert.equal(invalidThumbnail.service.thumbnailUrl, null);
  assert.deepEqual(
    await loadOutletListing({
      ...args,
      filters: { ...filters, type: 'service' },
      servicesEnabled: false,
    }),
    { items: [], cursor: null },
  );
  assert.equal(fetch.mock.calls.length, 1);
});

it('writes service favorites to the typed upstream route and checks the response identity', async (t) => {
  const { paywallId, ...args } = favoriteArgs();
  const confirmed = {
    serviceId: paywallId,
    viewerId: args.viewerId,
    isFavorite: args.isFavorite,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(confirmed));
  assert.deepEqual(await setOutletFavorite({ ...args, serviceId: paywallId }), confirmed);
  assert.equal(
    new URL(String(fetch.mock.calls[0].arguments[0])).pathname,
    '/api/outlet/favorites/service/paywall-one',
  );
  fetch.mock.mockImplementation(async () => Response.json(favoritePayload()));
  await assert.rejects(
    setOutletFavorite({ ...args, serviceId: paywallId }),
    (err) => err instanceof Response && err.status === 502,
  );
});
