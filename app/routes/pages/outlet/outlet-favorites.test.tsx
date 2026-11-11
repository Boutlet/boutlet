import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';

import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import * as button from '~/components/ui/primitives/button';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';

import { loadModule } from '../../../../tests/helpers/load-module';
import { outletCopy } from './outlet-copy';

const root = { user: { id: 'viewer' }, lang: 'ko' };
const page = loadModule<typeof import('./outlet-page')>(
  new URL('./outlet-page.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    react: React,
    'react-router': {
      ...router,
      useNavigation: () => ({ state: 'idle' }),
      useRevalidator: () => ({ state: 'idle', revalidate: async () => undefined }),
    },
    '~/components/page-seo': { PageSeo },
    '~/components/ui/primitives/button': button,
    '~/hooks/use-root-loader-data': { default: () => root },
    '~/lib/i18n/site-path': { getLocalizedSitePath },
    '~/lib/seo/site-seo': { getSitePageSeoUrl },
    './outlet-copy': { outletCopy },
    './outlet-content': {
      OutletResults: ({ favorites }: { favorites?: boolean }) => (
        <div data-private-results={favorites} />
      ),
    },
  },
);
const favoritesLoader = () => undefined;
const favoritesRoute = loadModule<typeof import('./outlet-favorites')>(
  new URL('./outlet-favorites.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    '~/.server/controllers/outlet/outlet.controller': {
      outletFavoritesLoader: favoritesLoader,
    },
    '~/components/page-seo': { pageSeoRouteHandle },
    './outlet-page': page,
  },
);
function render(viewerId = 'viewer', language = 'ko') {
  const data: OutletLoaderData = {
    scope: { viewerId, language },
    filters: { q: '', category: 'all', sort: 'latest', maxPrice: '', hideOwned: false },
    listing: { items: [], cursor: null },
  };
  const Route = favoritesRoute.default;
  return renderToStaticMarkup(
    <router.MemoryRouter initialEntries={['/outlet/favorites']}>
      <Route {...({ loaderData: data } as React.ComponentProps<typeof Route>)} />
    </router.MemoryRouter>,
  );
}

test('favorites route is private and noindex in both HTTP headers and HTML metadata', () => {
  assert.equal(favoritesRoute.loader, favoritesLoader);
  assert.equal(favoritesRoute.handle.outletView, 'favorites');
  const headers = new Headers(favoritesRoute.headers({} as never));
  assert.equal(headers.get('Cache-Control'), 'private, no-store');
  assert.equal(headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal(headers.get('Vary'), 'Cookie, Accept-Language');
  const html = render();
  assert.match(html, /<meta name="robots" content="noindex,nofollow"/);
  assert.match(html, /<title>관심 콘텐츠 \| Boutlet<\/title>/);
  assert.match(html, /data-private-results="true"/);
  assert.doesNotMatch(html, /rel="canonical"|hrefLang=/);
});

test('favorite results stay hidden when the loader belongs to a different viewer or language', () => {
  for (const html of [render('previous-viewer'), render('viewer', 'en')]) {
    assert.match(html, /role="status"/);
    assert.doesNotMatch(html, /data-private-results/);
  }
});
