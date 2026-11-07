import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';
import ts from 'typescript';

import { getDocsCopy } from '~/.server/controllers/docs/docs-copy';
import { MarkdownIcon } from '~/components/icons/markdown-icon';
import * as pageSeo from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import * as locales from '~/lib/docs/locales';
import * as paths from '~/lib/docs/paths';
import * as docsSeo from '~/lib/docs/seo';
import type { CompiledDoc } from '~/lib/docs/types';
import * as jsonLd from '~/lib/seo/json-ld';

import { DocsPager } from './components/docs-pager';
import { DocsSearchForm } from './components/docs-search-form';
import { DocsToc } from './components/docs-toc';
import { useDocsActiveHeading } from './components/use-docs-active-heading';

/** Only server transport imports are replaced. The page, SEO components, date
 * formatting and navigation render as their production implementations in SSR.
 */
function pageModule(name: 'docs-page' | 'docs-search' = 'docs-page') {
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: React,
    'react-router': router,
    'lucide-react': { ArrowUpRight, ArrowRight, Search },
    '~/.server/controllers/docs/docs.controller': {},
    '~/components/icons/markdown-icon': { MarkdownIcon },
    '~/components/page-seo': pageSeo,
    '~/components/ui/primitives/button': { Button },
    '~/lib/docs/locales': locales,
    '~/lib/docs/paths': paths,
    '~/lib/docs/seo': docsSeo,
    '~/lib/seo/json-ld': jsonLd,
    '~/lib/seo/constants': { BOUTLET_SITE_ORIGIN: 'https://www.boutlet.io' },
    './components/docs-pager': { DocsPager },
    './components/docs-search-form': { DocsSearchForm },
    './components/docs-toc': { DocsToc },
    './components/use-docs-active-heading': { useDocsActiveHeading },
  };
  const source = readFileSync(new URL(`./${name}.tsx`, import.meta.url), 'utf8');
  const module = { exports: {} as Record<string, any> };
  new Function(
    'require',
    'module',
    'exports',
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
  )(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected page dependency ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}
const api = pageModule();
const document = (
  locale: locales.DocsLocale,
  changes: Partial<CompiledDoc> = {},
): CompiledDoc => ({
  id: 'first-post',
  locale,
  slug: 'guides/first-post',
  title: 'First post',
  description: 'Create a post.',
  updatedAt: '2026-10-15T23:59:00.000Z',
  section: 'guides',
  order: 1,
  aliases: [],
  availableLanguages: ['en', 'ja', 'ko'],
  html: '<h1>First post</h1><p>Public documentation body.</p>',
  markdown: '# First post',
  toc: [],
  ...changes,
});
function render(element: React.ReactNode, locale: locales.DocsLocale) {
  const context = { locale, copy: getDocsCopy(locale), documents: [] };
  const instance = router.createMemoryRouter(
    [
      {
        element: <router.Outlet context={context} />,
        children: [{ path: '*', element }],
      },
    ],
    { initialEntries: [`/docs/${locale}/guides/first-post`] },
  );
  try {
    return renderToStaticMarkup(<router.RouterProvider router={instance} />);
  } finally {
    instance.dispose();
  }
}
function dataFor(locale: locales.DocsLocale, changes: Partial<CompiledDoc> = {}) {
  const doc = document(locale, changes);
  const { markdown: _markdown, ...pageDocument } = doc;
  return { document: pageDocument, ...docsSeo.buildDocsSeo(doc) };
}

test('initial document HTML has self canonical, reciprocal languages, only other OG locales and real modification date', () => {
  for (const { code } of locales.DOCS_LOCALES) {
    const loaderData = dataFor(code);
    const html = render(React.createElement(api.default, { loaderData }), code);
    assert.ok(html.includes(`<link rel="canonical" href="${loaderData.canonicalUrl}"`));
    for (const { hrefLang, href } of loaderData.alternateUrls)
      assert.ok(
        html.includes(`hrefLang="${hrefLang}" href="${href}"`) ||
          html.includes(`href="${href}" hrefLang="${hrefLang}"`),
        hrefLang,
      );
    assert.ok(html.includes(`property="og:locale" content="${loaderData.ogLocale}"`));
    for (const code of loaderData.ogAlternateLocales)
      assert.ok(html.includes(`property="og:locale:alternate" content="${code}"`));
    assert.ok(
      !html.includes(`property="og:locale:alternate" content="${loaderData.ogLocale}"`),
    );
    assert.match(
      html,
      /property="article:modified_time" content="2026-10-15T23:59:00.000Z"/,
    );
    assert.doesNotMatch(html, /property="article:published_time"/);
    assert.ok(html.includes(getDocsCopy(code).lastUpdated));
    assert.ok(
      html.includes(
        `<time dateTime="${loaderData.document.updatedAt}">${docsSeo.formatDocsUpdatedAt(loaderData.document.updatedAt, code)}</time>`,
      ),
    );
    assert.ok(html.includes('Public documentation body.'));
    assert.deepEqual(api.meta({ loaderData }), [{ 'script:ld+json': loaderData.jsonLd }]);
  }
});

test('document publication date is emitted only when explicitly backed by metadata', () => {
  const loaderData = dataFor('ko', { publishedAt: '2026-10-01T00:00:00.000Z' });
  const html = render(React.createElement(api.default, { loaderData }), 'ko');
  assert.match(
    html,
    /property="article:published_time" content="2026-10-01T00:00:00.000Z"/,
  );
  const article = (loaderData.jsonLd['@graph'] as jsonLd.JsonLdNode[]).find(
    (node) => node['@type'] === 'TechArticle',
  );
  assert.equal(article?.datePublished, loaderData.document.publishedAt);
});

test('missing or errored document data omits JSON-LD and error UI stays noindex without alternate links', () => {
  assert.deepEqual(
    api.meta({ error: new Error('Unavailable'), loaderData: dataFor('en') }),
    [],
  );
  assert.deepEqual(api.meta({ loaderData: undefined }), []);
  for (const status of [404, 500]) {
    const html = render(
      React.createElement(api.ErrorBoundary, {
        error: { status, statusText: 'Error', internal: false, data: '' },
      }),
      'ko',
    );
    assert.match(html, /name="robots" content="noindex,follow"/);
    assert.doesNotMatch(html, /hrefLang=|application\/ld\+json|article:modified_time/);
  }
});

test('document search stays noindex and never invents a document translation cluster or article metadata', () => {
  const search = pageModule('docs-search');
  const html = render(
    React.createElement(search.default, { loaderData: { query: 'choice', results: [] } }),
    'ja',
  );
  assert.match(html, /name="robots" content="noindex,follow"/);
  assert.doesNotMatch(
    html,
    /hrefLang=|application\/ld\+json|article:modified_time|article:published_time/,
  );
  assert.equal(search.meta, undefined);
});
