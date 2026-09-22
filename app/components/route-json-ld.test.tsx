import assert from 'node:assert/strict';
import test from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createStaticHandler,
  createStaticRouter,
  type MetaFunction,
  Outlet,
  StaticRouterProvider,
  UNSAFE_FrameworkContext as FrameworkContext,
} from 'react-router';

import { RouteJsonLd } from './route-json-ld';

const malicious = '</script><script>alert("x")</script>&\u2028\u2029';

async function renderRoute({
  url = '/post',
  failure = false,
}: {
  url?: string;
  failure?: boolean;
} = {}) {
  const client = new QueryClient();
  const graph = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: malicious,
  };
  function Document() {
    return (
      <QueryClientProvider client={client}>
        <html lang="en">
          <head>
            <RouteJsonLd />
          </head>
          <body>
            <Outlet />
          </body>
        </html>
      </QueryClientProvider>
    );
  }
  const routes = [
    {
      id: 'root',
      path: '/',
      Component: Document,
      children: [
        {
          id: 'post',
          path: 'post',
          loader: () => {
            if (failure) throw new Response('Missing', { status: 404 });
            return graph;
          },
          Component: () => <p>Post</p>,
          ErrorBoundary: () => <p>Missing</p>,
        },
        { id: 'private', path: 'private', Component: () => <p>Private</p> },
      ],
    },
  ];
  const routeModules = {
    root: {
      default: Document,
      meta: () => [{ 'script:ld+json': { '@type': 'WebSite' } }],
    },
    post: {
      default: () => null,
      meta: (({ loaderData, error }) =>
        !error && loaderData ? [{ 'script:ld+json': loaderData }] : []) as MetaFunction,
    },
    private: { default: () => null, meta: () => [] },
  };
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request(`https://www.boutlet.io${url}`));
  assert.ok(!(context instanceof Response));
  const router = createStaticRouter(handler.dataRoutes, context);
  const framework = { routeModules, isSpaMode: false } as unknown as NonNullable<
    React.ContextType<typeof FrameworkContext>
  >;
  const html = renderToStaticMarkup(
    <FrameworkContext.Provider value={framework}>
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </FrameworkContext.Provider>,
  );
  client.clear();
  return html;
}

test('native route JSON-LD is emitted once in the actual head and safely escaped', async () => {
  const html = await renderRoute();
  const head = html.match(/<head>(.*?)<\/head>/s)?.[1] ?? '';
  const body = html.match(/<body>(.*?)<\/body>/s)?.[1] ?? '';
  assert.equal((head.match(/type="application\/ld\+json"/g) ?? []).length, 1);
  assert.doesNotMatch(body, /application\/ld\+json/);
  assert.doesNotMatch(head, /<script>alert/);
  const source = head.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
  assert.ok(source);
  assert.equal(JSON.parse(source).headline, malicious);
  assert.doesNotMatch(head, /WebSite/);
});

test('a private leaf clears inherited graph metadata', async () => {
  assert.doesNotMatch(await renderRoute({ url: '/private' }), /application\/ld\+json/);
});

test('failed loaders render their error boundary without stale content JSON-LD', async () => {
  const html = await renderRoute({ failure: true });
  assert.match(html, /Missing/);
  assert.doesNotMatch(html, /application\/ld\+json/);
});
