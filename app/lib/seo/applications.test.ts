import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createStaticHandler,
  createStaticRouter,
  type MetaFunction,
  Outlet,
  StaticRouterProvider,
  UNSAFE_FrameworkContext as FrameworkContext,
} from 'react-router';
import ts from 'typescript';

import { RouteJsonLd } from '~/components/route-json-ld';
import { uiLanguage } from '~/lib/i18n/translate';

import { BOUTLET_SITE_ORIGIN } from './constants';
import * as jsonLd from './json-ld';
import { BOUTLET_APPLICATION } from './mobile-app';

function graphNodes(graph: jsonLd.JsonLdNode) {
  return graph['@graph'] as jsonLd.JsonLdNode[];
}

function applicationNodes(graph: jsonLd.JsonLdNode) {
  return graphNodes(graph).filter((node) =>
    ['WebApplication', 'MobileApplication'].includes(String(node['@type'])),
  );
}

/** Exercise the production home meta without importing server loaders or UI providers. */
function homeMeta() {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('../../routes/pages/home/home.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  );
  const mocks: Record<string, unknown> = {
    '~/lib/seo/constants': { BOUTLET_SITE_ORIGIN },
    '~/lib/seo/json-ld': jsonLd,
    '~/lib/i18n/translate': { uiLanguage },
  };
  const module = { exports: {} as { meta: MetaFunction } };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => mocks[name] ?? {},
    module,
    module.exports,
  );
  return module.exports.meta;
}

const applicationReferences = [
  { '@id': BOUTLET_APPLICATION.webApplicationId },
  { '@id': BOUTLET_APPLICATION.mobileApplicationId },
];

test('production homes share application identities while retaining their canonical and translated copy', () => {
  const meta = homeMeta();
  for (const [pathname, language, description] of [
    ['/', 'ja', '日本語の説明'],
    ['/en', 'en', 'English description'],
    ['/ja', 'ja', '日本語の説明'],
    ['/ko', 'ko', '한국어 설명'],
  ]) {
    const url = `${BOUTLET_SITE_ORIGIN}${pathname === '/' ? `/${language}` : pathname}`;
    const args = {
      loaderData: {},
      matches: [
        {
          id: 'root',
          loaderData: { lang: language, t: { meta: { title: 'Boutlet', description } } },
        },
      ],
      location: { pathname, search: '?sort=recent', hash: '#feed' },
    } as unknown as Parameters<MetaFunction>[0];
    const descriptors = meta(args);
    assert.equal(descriptors.length, 1);
    const graph = (descriptors[0] as { 'script:ld+json': jsonLd.JsonLdNode })[
      'script:ld+json'
    ];
    const nodes = graphNodes(graph);
    const [organization, website, page] = nodes;
    assert.equal(organization['@id'], `${BOUTLET_SITE_ORIGIN}/#organization`);
    assert.equal(
      organization.sameAs,
      `${BOUTLET_APPLICATION.landingOrigin}/#organization`,
    );
    assert.deepEqual(organization.logo, {
      '@type': 'ImageObject',
      url: BOUTLET_APPLICATION.organizationLogoUrl,
    });
    assert.deepEqual(organization.brand, { '@type': 'Brand', name: 'Boutlet' });
    assert.deepEqual(organization.contactPoint, {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'support@boutlet.io',
    });
    assert.equal(website['@id'], `${BOUTLET_SITE_ORIGIN}/#website`);
    assert.deepEqual(website.about, applicationReferences);
    assert.equal(page['@type'], 'CollectionPage');
    assert.equal(page['@id'], `${url}#webpage`);
    assert.equal(page.url, url);
    assert.equal(page.inLanguage, language);
    assert.equal(page.description, description);
    assert.deepEqual(page.about, applicationReferences);
    assert.deepEqual(page.isPartOf, { '@id': website['@id'] });
    assert.equal(new Set(nodes.map((node) => node['@id'])).size, nodes.length);
    const applications = applicationNodes(graph);
    assert.equal(applications.length, 2);
    for (const application of applications) {
      assert.equal(application.description, description);
      assert.equal(application.name, 'Boutlet');
      assert.equal(application.image, BOUTLET_APPLICATION.iconUrl);
      assert.deepEqual(application.publisher, { '@id': organization['@id'] });
      assert.equal('offers' in application, false);
      assert.equal('aggregateRating' in application, false);
      assert.equal('softwareVersion' in application, false);
    }
    const [web, mobile] = applications;
    assert.equal(web['@id'], BOUTLET_APPLICATION.webApplicationId);
    assert.equal(web.url, BOUTLET_SITE_ORIGIN);
    assert.deepEqual(web.inLanguage, ['en', 'ja', 'ko']);
    assert.equal(mobile['@id'], BOUTLET_APPLICATION.mobileApplicationId);
    assert.equal(mobile.url, BOUTLET_APPLICATION.landingOrigin);
    assert.deepEqual(mobile.operatingSystem, ['iOS', 'Android']);
    assert.deepEqual(mobile.installUrl, [
      BOUTLET_APPLICATION.iosStoreUrl,
      BOUTLET_APPLICATION.androidStoreUrl,
    ]);
    assert.equal(
      'inLanguage' in mobile,
      false,
      'native support languages are not inferred',
    );
  }
});

test('home errors or absent request data emit no graph or application metadata', () => {
  const meta = homeMeta();
  const args = {
    loaderData: {},
    matches: [{ id: 'root', loaderData: { lang: 'en', t: { meta: {} } } }],
    location: { pathname: '/' },
  } as unknown as Parameters<MetaFunction>[0];
  for (const overrides of [
    { error: new Error('Unavailable') },
    { loaderData: undefined },
    { matches: [] },
  ]) {
    assert.deepEqual(meta({ ...args, ...overrides }), []);
  }
  assert.deepEqual(jsonLd.jsonLdMeta(null), []);
});

test('application graphs require explicit home opt-in and cannot leak to content or private URLs', () => {
  assert.equal(
    applicationNodes(jsonLd.buildPageJsonLd({ url: '/', name: 'Home' })).length,
    0,
  );
  for (const url of [
    '/explore',
    '/ko/channels',
    '/markets/BTC',
    '/posts/id/ko',
    '/@jin',
    '/terms/en',
    '/admin',
    '/register',
    '/auth/callback',
    'https://www.boutlet.app/',
    'https://example.com/ko',
  ]) {
    const graph = jsonLd.buildPageJsonLd({
      url,
      name: 'Page',
      language: 'es',
      includeApplications: true,
    });
    assert.equal(applicationNodes(graph).length, 0, url);
    assert.equal('about' in graphNodes(graph)[1], false, url);
    assert.equal('about' in graphNodes(graph)[2], false, url);
  }
});

test('application references preserve caller-owned subjects, entities and node order', () => {
  const subject = { '@type': 'Thing', name: 'Existing subject' };
  const work = { '@type': 'Article', '@id': 'https://www.boutlet.io/#work' };
  const graph = jsonLd.buildPageJsonLd({
    url: '/ko?sort=recent#feed',
    name: 'Home',
    language: 'en',
    about: [subject],
    mainEntity: { '@id': work['@id'] },
    nodes: [work],
    includeApplications: true,
  });
  const nodes = graphNodes(graph);
  assert.equal(nodes[2]['@id'], 'https://www.boutlet.io/ko#webpage');
  assert.equal(nodes[2].inLanguage, 'ko');
  assert.deepEqual(nodes[2].about, [subject, ...applicationReferences]);
  assert.deepEqual(nodes[2].mainEntity, { '@id': work['@id'] });
  assert.deepEqual(nodes[3], work);
});

test('application descriptions serialize safely into the existing single Router head script', async () => {
  const malicious = '</script><script>alert("x")</script>&\u2028\u2029';
  const graph = jsonLd.buildPageJsonLd({
    url: '/',
    name: 'Home',
    description: malicious,
    includeApplications: true,
  });
  const client = new QueryClient();
  function Document() {
    return createElement(
      QueryClientProvider,
      { client },
      createElement(
        'html',
        null,
        createElement('head', null, createElement(RouteJsonLd)),
        createElement('body', null, createElement(Outlet)),
      ),
    );
  }
  const routes = [{ id: 'root', path: '/', Component: Document }];
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request(`${BOUTLET_SITE_ORIGIN}/`));
  assert.ok(!(context instanceof Response));
  const router = createStaticRouter(handler.dataRoutes, context);
  const framework = {
    routeModules: { root: { default: Document, meta: () => jsonLd.jsonLdMeta(graph) } },
    isSpaMode: false,
  } as unknown as NonNullable<React.ContextType<typeof FrameworkContext>>;
  const html = renderToStaticMarkup(
    createElement(
      FrameworkContext.Provider,
      { value: framework },
      createElement(StaticRouterProvider, { router, context, hydrate: false }),
    ),
  );
  client.clear();
  const head = html.match(/<head>(.*?)<\/head>/s)?.[1] ?? '';
  const body = html.match(/<body>(.*?)<\/body>/s)?.[1] ?? '';
  assert.equal((head.match(/type="application\/ld\+json"/g) ?? []).length, 1);
  assert.doesNotMatch(head, /<script>alert/);
  assert.doesNotMatch(body, /application\/ld\+json/);
  const source = head.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
  assert.ok(source);
  assert.deepEqual(JSON.parse(source), graph);
});
