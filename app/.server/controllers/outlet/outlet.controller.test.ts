import assert from 'node:assert/strict';
import { it } from 'node:test';

import { data, redirect } from 'react-router';

import { isPublicOriginRequest } from '~/.server/lib/public-origin';
import { readUiLanguageHeader, UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { readOutletFilters } from '~/lib/outlet/outlet-query';
import { resolveOutletLocaleRoute } from '~/lib/outlet/outlet-route';

import { loadModule } from '../../../../tests/helpers/load-module';

function fixture(viewerId: string | null = 'viewer', language = 'ko', catalog = true) {
  const calls: any[] = [];
  const mutations: any[] = [];
  const api = loadModule<typeof import('./outlet.controller')>(
    new URL('./outlet.controller.ts', import.meta.url),
    {
      'react-router': { data, redirect },
      '~/.server/lib/public-origin': { isPublicOriginRequest },
      '~/.server/lib/request-context': {
        getRequestContext: () => ({
          getLanguage: () => language,
          getUser: async () => (viewerId ? { id: viewerId } : null),
        }),
      },
      '~/.server/services/logs/error-log.service': {
        withControllerErrorLog: (_: unknown, fn: unknown) => fn,
      },
      '~/.server/services/outlet/outlet-api.service': {
        OUTLET_HEADERS: {
          'Cache-Control': 'private, no-store',
          Vary: 'Cookie, Accept-Language',
        },
        OUTLET_FAVORITES_HEADERS: {
          'Cache-Control': 'private, no-store',
          Vary: 'Cookie, Accept-Language',
          'X-Robots-Tag': 'noindex, nofollow',
        },
        loadOutletListing: async (args: unknown) => {
          calls.push(args);
          return { items: [], cursor: null };
        },
        setOutletFavorite: async (args: any) => {
          mutations.push(args);
          return {
            ...(args.serviceId
              ? { serviceId: args.serviceId }
              : { paywallId: args.paywallId }),
            isFavorite: args.isFavorite,
            viewerId: args.viewerId,
          };
        },
      },
      '~/.server/services/paid-services/service-features.server': {
        serviceFeatures: () => ({ catalog, checkout: false }),
      },
      '~/lib/outlet/outlet-query': { readOutletFilters },
      '~/lib/outlet/outlet-route': { resolveOutletLocaleRoute },
      '~/lib/i18n/request-language': { readUiLanguageHeader },
    },
  );
  const args = (
    path: string,
    init?: RequestInit,
    requestOrigin = 'https://boutlet.test',
  ) =>
    ({
      request: new Request(`${requestOrigin}${path}`, init),
      context: {},
      url: new URL(`${requestOrigin}${path}`),
    }) as any;
  return { api, calls, mutations, args };
}

it('redirects legacy language URLs before loading and keeps the neutral URL', async () => {
  const f = fixture();
  const response = (await f.api.outletLoader(f.args('/en/outlet?q=test'))) as Response;
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), '/outlet?q=test');
  assert.equal(f.calls.length, 0);
  const result: any = await f.api.outletLoader(f.args('/outlet'));
  assert.equal(result.data.scope.language, 'ko');
  assert.equal(result.data.scope.viewerId, 'viewer');
});

it('uses the current preference for both neutral routes without a language redirect', async () => {
  for (const language of ['en', 'ja', 'ko']) {
    const f = fixture('viewer', language);
    for (const [path, load] of [
      ['/outlet', f.api.outletLoader],
      ['/outlet/library', f.api.outletLibraryLoader],
      ['/outlet/favorites', f.api.outletFavoritesLoader],
    ] as const) {
      const result: any = await load(f.args(path));
      assert.equal(result.data.scope.language, language);
      assert.equal(f.calls.at(-1).language, language);
    }
    const response = (await f.api.outletLibraryLoader(
      f.args('/ja/outlet/library?cursor=next'),
    )) as Response;
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), '/outlet/library?cursor=next');
  }
});

it('marks library and filtered listings private/noindex without indexing purchase metadata', async () => {
  const f = fixture();
  for (const [path, load] of [
    ['/outlet/library', f.api.outletLibraryLoader],
    ['/outlet/favorites', f.api.outletFavoritesLoader],
    ['/outlet?q=test', f.api.outletLoader],
  ] as const) {
    const result: any = await load(f.args(path));
    assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
    assert.match(result.init.headers['X-Robots-Tag'], /noindex/);
  }
  assert.equal(f.calls[0].library, true);
});

it('rejects invalid filters before any listing query', async () => {
  const f = fixture();
  await assert.rejects(
    f.api.outletLoader(f.args('/outlet?category=invalid')),
    (e) => e instanceof Response && e.status === 400,
  );
  assert.equal(f.calls.length, 0);
});

it('resources retain the list language and return private noindex JSON without redirects', async () => {
  const f = fixture('viewer', 'ko');
  for (const [path, loader] of [
    ['/resources/outlet/items?sort=sales&cursor=next', f.api.outletItemsResourceLoader],
    ['/resources/outlet/library', f.api.outletLibraryResourceLoader],
    ['/resources/outlet/favorites', f.api.outletFavoritesResourceLoader],
  ] as const) {
    const response = (await loader(
      f.args(path, { headers: { [UI_LANGUAGE_HEADER]: 'ja' } }),
    )) as Response;
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const payload = await response.json();
    assert.deepEqual(payload.scope, {
      viewerId: 'viewer',
      language: 'ja',
      servicesEnabled: true,
    });
    assert.equal(f.calls.at(-1).language, 'ja');
  }
  assert.equal(f.calls[0].cursor, 'next');
  assert.equal(f.calls[0].filters.sort, 'sales');
  assert.equal(f.calls[1].filters.sort, 'latest');
  assert.equal(f.calls[2].filters.sort, 'latest');
  assert.equal(f.calls[2].favorites, true);
  assert.equal(f.calls[2].library, false);
});

it('removes retired price-range filters and their cursors before loading either storefront tab', async () => {
  const f = fixture();
  for (const [path, load] of [
    ['/outlet', f.api.outletLoader],
    ['/outlet/library', f.api.outletLibraryLoader],
    ['/outlet/favorites', f.api.outletFavoritesLoader],
  ] as const) {
    const response = (await load(
      f.args(`${path}?maxPrice=10&cursor=old&q=research&sort=price-asc`),
    )) as Response;
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), `${path}?q=research&sort=price-asc`);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
  assert.equal(f.calls.length, 0);
});

it('favorites aliases redirect privately and anonymous favorites preserve login scope', async () => {
  const f = fixture(null);
  const alias = (await f.api.outletFavoritesLoader(
    f.args('/ko/outlet/favorites?q=research'),
  )) as Response;
  assert.equal(alias.status, 308);
  assert.equal(alias.headers.get('location'), '/outlet/favorites?q=research');
  assert.equal(alias.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal(f.calls.length, 0);
  const result: any = await f.api.outletFavoritesLoader(f.args('/outlet/favorites'));
  assert.equal(result.data.scope.viewerId, null);
  assert.deepEqual(result.data.listing, { items: [], cursor: null });
  assert.equal(f.calls[0].favorites, true);
  assert.equal(f.calls[0].filters.sort, 'latest');
});

const favoriteRequest = (overrides: RequestInit = {}): RequestInit => ({
  method: 'POST',
  headers: {
    Origin: 'https://boutlet.test',
    'Sec-Fetch-Site': 'same-origin',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ paywallId: 'paywall-one', isFavorite: true }),
  ...overrides,
});

it('persists explicit favorite state for the authenticated viewer and returns private JSON', async () => {
  const f = fixture();
  for (const isFavorite of [true, false]) {
    const response = (await f.api.outletFavoritesResourceAction(
      f.args(
        '/resources/outlet/favorites',
        favoriteRequest({
          body: JSON.stringify({ paywallId: 'paywall-one', isFavorite }),
        }),
      ),
    )) as Response;
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.deepEqual(await response.json(), {
      paywallId: 'paywall-one',
      isFavorite,
      viewerId: 'viewer',
    });
    assert.equal(f.mutations.at(-1).viewerId, 'viewer');
  }
});

it('accepts public HTTPS favorite writes over the production HTTP proxy with a matching Host', async (t) => {
  const previousEnv = {
    NODE_ENV: process.env.NODE_ENV,
    OUTLET_PUBLIC_ORIGIN: process.env.OUTLET_PUBLIC_ORIGIN,
  };
  t.after(() => {
    for (const [name, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  process.env.NODE_ENV = 'production';
  delete process.env.OUTLET_PUBLIC_ORIGIN;

  const f = fixture();
  const path = '/resources/outlet/favorites';
  const headers = {
    Origin: 'https://www.boutlet.io',
    Host: 'www.boutlet.io',
    'Sec-Fetch-Site': 'same-origin',
    'Content-Type': 'application/json',
  };
  for (const isFavorite of [true, false]) {
    const response = await f.api.outletFavoritesResourceAction(
      f.args(
        path,
        favoriteRequest({
          headers,
          body: JSON.stringify({ paywallId: 'section', isFavorite }),
        }),
        'http://www.boutlet.io',
      ),
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).isFavorite, isFavorite);
    assert.equal(f.mutations.at(-1).request.headers.get('Origin'), headers.Origin);
  }

  for (const [requestOrigin, overrides] of [
    ['http://www.boutlet.io', { Origin: 'http://www.boutlet.io' }],
    ['http://www.boutlet.io', { Host: 'external.test' }],
    ['http://external.test', {}],
    ['http://www.boutlet.io', { 'Sec-Fetch-Site': 'cross-site' }],
  ] as const) {
    await assert.rejects(
      f.api.outletFavoritesResourceAction(
        f.args(
          path,
          favoriteRequest({
            headers: {
              ...headers,
              'X-Forwarded-Host': 'www.boutlet.io',
              'X-Forwarded-Proto': 'https',
              ...overrides,
            },
          }),
          requestOrigin,
        ),
      ),
      (error) => error instanceof Response && error.status === 403,
    );
  }
  assert.equal(f.mutations.length, 2);
});

it('rejects non-POST, cross-origin, missing-origin and unauthenticated writes before mutation', async () => {
  const f = fixture();
  for (const [init, status] of [
    [favoriteRequest({ method: 'PUT' }), 405],
    [favoriteRequest({ headers: { Origin: 'https://attacker.test' } }), 403],
    [favoriteRequest({ headers: {} }), 403],
    [favoriteRequest({ headers: { Origin: 'null' } }), 403],
    [
      favoriteRequest({
        headers: {
          Origin: 'https://boutlet.test',
          'Sec-Fetch-Site': 'cross-site',
        },
      }),
      403,
    ],
    [favoriteRequest({ headers: { Origin: 'https://boutlet.test/path' } }), 403],
  ] as const) {
    await assert.rejects(
      f.api.outletFavoritesResourceAction(f.args('/resources/outlet/favorites', init)),
      (e) =>
        e instanceof Response &&
        e.status === status &&
        e.headers.get('X-Robots-Tag') === 'noindex, nofollow',
    );
  }
  const guest = fixture(null);
  await assert.rejects(
    guest.api.outletFavoritesResourceAction(
      guest.args('/resources/outlet/favorites', favoriteRequest()),
    ),
    (e) => e instanceof Response && e.status === 401,
  );
  assert.equal(f.mutations.length, 0);
  assert.equal(guest.mutations.length, 0);
});

it('requires an exact JSON favorite command and rejects invalid or oversized bodies', async () => {
  const f = fixture();
  for (const body of [
    null,
    [],
    { paywallId: 'paywall-one' },
    { paywallId: 'paywall-one', isFavorite: 'true' },
    { paywallId: 'paywall-one', isFavorite: 1 },
    { paywallId: 'paywall-one', isFavorite: true, viewerId: 'another-viewer' },
    { paywallId: '../secret', isFavorite: true },
    { paywallId: 'a'.repeat(129), isFavorite: true },
    { paywallId: '', isFavorite: true },
  ]) {
    await assert.rejects(
      f.api.outletFavoritesResourceAction(
        f.args(
          '/resources/outlet/favorites',
          favoriteRequest({ body: JSON.stringify(body) }),
        ),
      ),
      (e) => e instanceof Response && e.status === 400,
    );
  }
  for (const body of ['{', ' '.repeat(1025)]) {
    await assert.rejects(
      f.api.outletFavoritesResourceAction(
        f.args('/resources/outlet/favorites', favoriteRequest({ body })),
      ),
      (e) => e instanceof Response && e.status === 400,
    );
  }
  await assert.rejects(
    f.api.outletFavoritesResourceAction(
      f.args(
        '/resources/outlet/favorites',
        favoriteRequest({
          headers: {
            Origin: 'https://boutlet.test',
            'Content-Type': 'text/plain',
          },
        }),
      ),
    ),
    (e) => e instanceof Response && e.status === 415,
  );
  assert.equal(f.mutations.length, 0);
});

it('accepts exactly one typed favorite and gates service writes with catalog availability', async () => {
  const path = '/resources/outlet/favorites';
  const body = { serviceId: 'service-one', isFavorite: true };
  const request = favoriteRequest({ body: JSON.stringify(body) });
  const f = fixture();
  const response = await f.api.outletFavoritesResourceAction(f.args(path, request));
  assert.deepEqual(await response.json(), { ...body, viewerId: 'viewer' });
  const disabled = fixture('viewer', 'ko', false);
  await assert.rejects(
    disabled.api.outletFavoritesResourceAction(disabled.args(path, request)),
    (err) => err instanceof Response && err.status === 404,
  );
  await assert.rejects(
    f.api.outletFavoritesResourceAction(
      f.args(
        path,
        favoriteRequest({ body: JSON.stringify({ ...body, paywallId: 'other' }) }),
      ),
    ),
    (err) => err instanceof Response && err.status === 400,
  );
});
