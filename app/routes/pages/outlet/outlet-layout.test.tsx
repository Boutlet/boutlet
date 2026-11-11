import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ReactNode } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';

import type { OutletLoaderData } from '~/lib/outlet/outlet.types';

import { loadModule } from '../../../../tests/helpers/load-module';

const { default: OutletLayout } = loadModule<typeof import('./outlet-layout')>(
  new URL('./outlet-layout.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    'react-router': router,
    '~/hooks/use-root-loader-data': {
      default: () => router.useRouteLoaderData('root'),
    },
    './outlet-content': {
      OutletContent: ({
        data,
        library,
        children,
      }: {
        data: OutletLoaderData;
        library: boolean;
        children: ReactNode;
      }) => (
        <div
          data-category={data.filters.category}
          data-query={data.filters.q}
          data-language={data.scope.language}
          data-library={library}
        >
          {children}
        </div>
      ),
    },
  },
);

test('shared Outlet header reads active child loader filters and current root language', () => {
  for (const library of [false, true]) {
    const app = router.createMemoryRouter(
      [
        {
          id: 'root',
          path: '/',
          loader: () => null,
          children: [
            {
              path: 'outlet',
              Component: OutletLayout,
              children: [
                {
                  id: 'catalog',
                  index: true,
                  loader: () => null,
                  handle: { outletView: 'all' },
                  element: <p>catalog results</p>,
                },
                {
                  id: 'library',
                  path: 'library',
                  loader: () => null,
                  handle: { outletView: 'library' },
                  element: <p>library results</p>,
                },
              ],
            },
          ],
        },
      ],
      {
        initialEntries: [
          library
            ? '/outlet/library?category=crypto&q=research'
            : '/outlet?category=crypto&q=research',
        ],
        hydrationData: {
          loaderData: {
            root: { lang: 'ko', user: { id: 'current-viewer' } },
            [library ? 'library' : 'catalog']: {
              scope: { language: 'en', viewerId: 'previous-viewer' },
              filters: {
                q: 'research',
                category: 'crypto',
                maxPrice: '',
                sort: 'rank',
                hideOwned: false,
              },
              listing: { items: [], cursor: null },
            },
          },
        },
      },
    );
    try {
      const html = renderToStaticMarkup(<router.RouterProvider router={app} />);
      assert.match(html, /data-category="crypto"/);
      assert.match(html, /data-query="research"/);
      assert.match(html, /data-language="ko"/);
      assert.match(html, new RegExp(`data-library="${library}"`));
      assert.match(html, new RegExp(`${library ? 'library' : 'catalog'} results`));
    } finally {
      app.dispose();
    }
  }
});
