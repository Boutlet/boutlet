import assert from 'node:assert/strict';
import { it } from 'node:test';

import { data, redirect } from 'react-router';

import { readOutletFilters } from '~/lib/outlet/outlet-query';
import { resolveOutletLocaleRoute } from '~/lib/outlet/outlet-route';

import { loadModule } from '../../../../tests/helpers/load-module';

function fixture(viewerId: string | null = 'viewer', language = 'ko') {
  const calls: any[] = [];
  const api = loadModule<typeof import('./outlet.controller')>(
    new URL('./outlet.controller.ts', import.meta.url),
    {
      'react-router': { data, redirect },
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
        loadOutletListing: async (args: unknown) => {
          calls.push(args);
          return { items: [], cursor: null };
        },
      },
      '~/lib/outlet/outlet-query': { readOutletFilters },
      '~/lib/outlet/outlet-route': { resolveOutletLocaleRoute },
    },
  );
  const args = (path: string) =>
    ({
      request: new Request(`https://boutlet.test${path}`),
      context: {},
      url: new URL(`https://boutlet.test${path}`),
    }) as any;
  return { api, calls, args };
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
    ] as const) {
      const result: any = await load(f.args(path));
      assert.equal(result.data.scope.language, language);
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

it('resources return scoped JSON with private noindex headers and never language-redirect', async () => {
  const f = fixture('viewer', 'ja');
  for (const [path, loader] of [
    ['/resources/outlet/items?sort=sales&cursor=next', f.api.outletItemsResourceLoader],
    ['/resources/outlet/library', f.api.outletLibraryResourceLoader],
  ] as const) {
    const response = (await loader(f.args(path))) as Response;
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const payload = await response.json();
    assert.deepEqual(payload.scope, { viewerId: 'viewer', language: 'ja' });
  }
  assert.equal(f.calls[0].cursor, 'next');
  assert.equal(f.calls[0].filters.sort, 'sales');
  assert.equal(f.calls[1].filters.sort, 'latest');
});

it('removes retired price-range filters and their cursors before loading either storefront tab', async () => {
  const f = fixture();
  for (const [path, load] of [
    ['/outlet', f.api.outletLoader],
    ['/outlet/library', f.api.outletLibraryLoader],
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
