import assert from 'node:assert/strict';
import test from 'node:test';

import { matchRoutes, type RouteObject } from 'react-router';

import config from './routes';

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

test('unified purchase routes use their own pages without Outlet product filters', () => {
  for (const [path, file] of [
    ['/outlet/purchases', 'purchases.tsx'],
    ['/outlet/purchases/sections/purchase-one', 'purchase.tsx'],
    ['/outlet/purchases/services/order-one', 'purchase.tsx'],
  ]) {
    const matches = matchRoutes(routes, path);
    assert.equal(matches?.at(-1)?.route.id, `routes/pages/outlet/${file}`);
    assert.ok(matches?.every(({ route }) => !route.id?.includes('outlet-layout')));
  }
  assert.equal(
    matchRoutes(routes, '/services/orders')?.at(-1)?.route.id,
    'routes/pages/services/orders.tsx',
  );
  assert.equal(
    matchRoutes(routes, '/services/orders/order-one')?.at(-1)?.route.id,
    'routes/pages/services/order.tsx',
  );
  assert.equal(
    matchRoutes(routes, '/@buyer/purchases')?.at(-1)?.route.id,
    'routes/pages/outlet/legacy-purchases.tsx',
  );
});

test('documentation owns its shell with independent search and Markdown resource routes', () => {
  const sitemap = matchRoutes(routes, '/docs/sitemap.xml');
  assert.equal(sitemap?.at(-1)?.route.id, 'routes/docs/docs-sitemap.ts');
  assert.ok(sitemap?.every(({ route }) => !route.id?.includes('docs-layout')));
  assert.equal(
    matchRoutes(routes, '/docs')?.at(-1)?.route.id,
    'routes/docs/docs-entry.ts',
  );
  for (const language of ['en', 'ja', 'ko']) {
    for (const [suffix, expected] of [
      ['overview', 'docs-page.tsx'],
      ['guides/posts', 'docs-page.tsx'],
      ['search?q=Signal', 'docs-search.tsx'],
      ['raw/overview.md', 'docs-markdown.ts'],
    ]) {
      const matches = matchRoutes(routes, `/docs/${language}/${suffix}`);
      assert.ok(matches?.at(-1)?.route.id?.endsWith(expected));
      assert.ok(matches?.every(({ route }) => route.id !== 'routes/layouts/default.tsx'));
      assert.equal(matches?.at(-1)?.params.lang, language);
    }
  }
  for (const path of ['/', '/en', '/posts/id', '/channels/crypto']) {
    assert.ok(
      matchRoutes(routes, path)?.every(
        ({ route }) => !route.id?.includes('routes/docs/'),
      ),
    );
  }
});

test('localized public routes resolve to the existing page modules without ambiguous profile matches', () => {
  const variants = [
    ['', 'home/home.tsx'],
    ['/explore', 'explore/explore.tsx'],
    ['/markets', 'markets/markets.tsx'],
    ['/markets/BTC', 'markets/market-detail.tsx'],
    ['/channels', 'channels/channels.tsx'],
    ['/channels/crypto', 'channels/channel-detail.tsx'],
  ];
  for (const language of ['en', 'ja', 'ko']) {
    for (const [path, module] of variants) {
      const match = matchRoutes(routes, `/${language}${path}`)?.at(-1);
      assert.ok(match?.route.id?.includes('localized-'));
      const entry = config
        .flatMap((route) => route.children ?? [])
        .find((route) => route.id === match?.route.id);
      assert.ok(entry?.file.endsWith(module));
    }
  }
  assert.equal(matchRoutes(routes, '/fr/explore'), null);
  assert.equal(matchRoutes(routes, '/ko/compose'), null);
  assert.ok(
    matchRoutes(routes, '/@en')?.some((match) =>
      match.route.id?.includes('user-profile'),
    ),
  );
  assert.ok(
    matchRoutes(routes, '/posts/id/ko')?.at(-1)?.route.id?.endsWith('post/post.tsx'),
  );
  assert.ok(matchRoutes(routes, '/terms/ko')?.at(-1)?.route.id?.includes('legal/terms'));
});

test('connected post lists have their own route without changing localized detail routes', () => {
  for (const path of [
    '/posts/source-id/connections',
    '/posts/source-id/connections?type=signal&sort=oldest',
  ]) {
    const matches = matchRoutes(routes, path);
    const leaf = matches?.at(-1);
    assert.equal(leaf?.route.id, 'routes/pages/post/connections/post-connections.tsx');
    assert.equal(leaf?.params.postId, 'source-id');
    assert.equal(leaf?.params.lang, undefined);
    assert.ok(matches?.some(({ route }) => route.id === 'routes/layouts/default.tsx'));
  }
  for (const suffix of ['', '/ko', '/en', '/ja']) {
    assert.equal(
      matchRoutes(routes, `/posts/source-id${suffix}`)?.at(-1)?.route.id,
      'routes/pages/post/post.tsx',
    );
  }
  assert.equal(matchRoutes(routes, '/admin/posts/source-id/connections'), null);
});

test('Outlet neutral entry and library resolve before profile fallback', () => {
  for (const [path, file] of [
    ['/outlet', 'outlet.tsx'],
    ['/outlet/library', 'outlet-library.tsx'],
  ]) {
    const matches = matchRoutes(routes, path);
    assert.equal(matches?.at(-1)?.route.id, `routes/pages/outlet/${file}`);
    assert.ok(matches?.every(({ route }) => !route.id?.includes('user-profile')));
  }
  assert.equal(matchRoutes(routes, '/fr/outlet'), null);
});

test('retired Outlet locale paths remain explicit redirect aliases', () => {
  for (const language of ['en', 'ja', 'ko']) {
    assert.equal(
      matchRoutes(routes, `/${language}/outlet`)?.at(-1)?.route.id,
      `outlet-alias-${language}`,
    );
    assert.equal(
      matchRoutes(routes, `/${language}/outlet/library`)?.at(-1)?.route.id,
      `outlet-library-alias-${language}`,
    );
  }
});

test('Outlet catalog and library share a persistent parent layout', () => {
  for (const [path, leaf] of [
    ['/outlet', 'outlet.tsx'],
    ['/outlet/library', 'outlet-library.tsx'],
  ]) {
    const matches = matchRoutes(routes, path);
    assert.equal(matches?.at(-1)?.route.id, `routes/pages/outlet/${leaf}`);
    assert.equal(matches?.at(-2)?.route.id, 'routes/pages/outlet/outlet-layout.tsx');
    assert.ok(matches?.some(({ route }) => route.id === 'routes/layouts/default.tsx'));
  }
});
