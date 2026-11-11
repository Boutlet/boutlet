import assert from 'node:assert/strict';
import test from 'node:test';

import { matchRoutes, type RouteObject } from 'react-router';

import config from '../../routes';
import { resolveOutletLocaleRoute } from './outlet-route';

test('neutral Outlet URLs use the UI preference without redirecting', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const page of ['/outlet', '/outlet/library', '/outlet/favorites']) {
      assert.deepEqual(resolveOutletLocaleRoute(`${page}?q=hello#cards`, language), {
        locale: language,
        canonicalPath: page,
      });
    }
  }
  assert.equal(resolveOutletLocaleRoute('/outlet', 'fr')?.locale, 'en');
});

test('favorites page, legacy aliases and resource resolve to explicit Outlet routes', () => {
  function routeObjects(entries: typeof config): RouteObject[] {
    return entries.map(
      ({ id, file, path, index, children }) =>
        ({
          id: id ?? file,
          path,
          index,
          ...(children && { children: routeObjects(children as typeof config) }),
        }) as RouteObject,
    );
  }
  const routes = routeObjects(config);
  const page = matchRoutes(routes, '/outlet/favorites');
  assert.equal(page?.at(-1)?.route.id, 'routes/pages/outlet/outlet-favorites.tsx');
  assert.equal(page?.at(-2)?.route.id, 'routes/pages/outlet/outlet-layout.tsx');
  assert.ok(page?.every(({ route }) => !route.id?.includes('user-profile')));
  for (const language of ['en', 'ja', 'ko']) {
    assert.equal(
      matchRoutes(routes, `/${language}/outlet/favorites`)?.at(-1)?.route.id,
      `outlet-favorites-alias-${language}`,
    );
  }
  assert.equal(
    matchRoutes(routes, '/resources/outlet/favorites')?.at(-1)?.route.id,
    'routes/apis/outlet-favorites.ts',
  );
  assert.equal(matchRoutes(routes, '/fr/outlet/favorites'), null);
  assert.equal(matchRoutes(routes, '/outlet/favorites/extra'), null);
});

test('retired language aliases redirect once to the neutral URL without overriding preferences', () => {
  for (const alias of ['en', 'ja', 'ko']) {
    assert.deepEqual(resolveOutletLocaleRoute(`/${alias}/outlet?q=hello#cards`, 'ko'), {
      locale: 'ko',
      canonicalPath: '/outlet',
      redirect: { path: '/outlet?q=hello#cards', status: 308 },
    });
    assert.deepEqual(
      resolveOutletLocaleRoute(`/${alias}/outlet/favorites?q=hello`, 'ja'),
      {
        locale: 'ja',
        canonicalPath: '/outlet/favorites',
        redirect: { path: '/outlet/favorites?q=hello', status: 308 },
      },
    );
  }
  assert.deepEqual(resolveOutletLocaleRoute('/KO/OUTLET/LIBRARY/?cursor=next', 'en'), {
    locale: 'en',
    canonicalPath: '/outlet/library',
    redirect: { path: '/outlet/library?cursor=next', status: 308 },
  });
  assert.deepEqual(resolveOutletLocaleRoute('/OUTLET/'), {
    locale: 'en',
    canonicalPath: '/outlet',
    redirect: { path: '/outlet', status: 308 },
  });
  assert.deepEqual(resolveOutletLocaleRoute('/KO/OUTLET/FAVORITES/?cursor=next', 'en'), {
    locale: 'en',
    canonicalPath: '/outlet/favorites',
    redirect: { path: '/outlet/favorites?cursor=next', status: 308 },
  });
  for (const path of [
    '/fr/outlet',
    '/outlet/extra',
    '/ko/outlet/library/extra',
    '/outlet/favorites/extra',
  ])
    assert.equal(resolveOutletLocaleRoute(path), null);
});
