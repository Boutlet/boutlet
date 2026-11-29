import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { createRequestHandler, type ServerBuild } from 'react-router';
import ts from 'typescript';

import { buildDocsSeo } from '~/lib/docs/seo';
import type { DocSummary } from '~/lib/docs/types';

import { createRequestMiddleware } from '../../lib/request-context';
import { compileDocsSources, summarizeDoc } from './docs-core';
import { buildDocsSitemap, docsSitemapResponse } from './docs-sitemap';

function summary(locale: 'en' | 'ja' | 'ko', updatedAt: string): DocSummary {
  return {
    id: 'overview',
    locale,
    slug: 'overview',
    title: `${locale} overview`,
    description: `${locale} description`,
    section: 'start',
    order: 10,
    aliases: [],
    availableLanguages: ['en', 'ja', 'ko'],
    updatedAt,
  };
}
const documents = [
  summary('en', '2026-10-15T00:00:00.000Z'),
  summary('ja', '2026-10-16T01:23:45.000Z'),
  summary('ko', '2026-10-17T02:34:56.000Z'),
];

function readSources(directory = resolve('app/docs/content')): Record<string, string> {
  return Object.fromEntries(
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = resolve(directory, entry.name);
      return entry.isDirectory()
        ? Object.entries(readSources(path))
        : entry.name.endsWith('.md')
          ? [[path, readFileSync(path, 'utf8')]]
          : [];
    }),
  );
}

test('the complete checked-in three-language corpus shares canonical URLs and exact dates with HTML/JSON-LD', () => {
  const corpus = compileDocsSources(readSources()).map(({ document }) =>
    summarizeDoc(document),
  );
  assert.equal(corpus.length, 27);
  const { xml } = buildDocsSitemap(corpus);
  assert.equal((xml.match(/<url>/g) ?? []).length, 27);
  assert.doesNotMatch(xml, /<xhtml:link|<priority|<changefreq|\/raw\/|\/search/);
  for (const [, loc] of xml.matchAll(/<loc>([^<]+)<\/loc>/g))
    assert.doesNotMatch(loc, /[?#]/);
  for (const document of corpus) {
    const seo = buildDocsSeo(document);
    assert.ok(
      xml.includes(
        `<loc>${seo.canonicalUrl}</loc><lastmod>${document.updatedAt}</lastmod>`,
      ),
    );
    assert.equal(seo.alternateUrls.length, 4);
    assert.equal(
      seo.alternateUrls.find(({ hrefLang }) => hrefLang === 'x-default')?.href,
      `https://www.boutlet.io/docs/en/${document.slug}`,
    );
    const article = (seo.jsonLd['@graph'] as Record<string, unknown>[]).find(
      (node) => node['@type'] === 'TechArticle',
    );
    assert.equal(article?.dateModified, document.updatedAt);
    assert.equal(article?.url, seo.canonicalUrl);
    assert.equal(article?.inLanguage, document.locale);
  }
  assert.equal(corpus.filter(({ status }) => status === 'preview').length, 3);
  assert.equal((xml.match(/\/extensions<\/loc>/g) ?? []).length, 3);
  assert.equal(corpus.filter(({ status }) => status === 'experimental').length, 6);
  for (const slug of ['paid-sections', 'paid-services']) {
    for (const locale of ['en', 'ja', 'ko']) {
      const paid = corpus.find(
        (document) => document.locale === locale && document.slug === slug,
      );
      assert.equal(paid?.status, 'experimental');
      assert.ok(xml.includes(`<loc>https://www.boutlet.io/docs/${locale}/${slug}</loc>`));
    }
  }
});

test('each translation retains its own date; deterministic output is independent of order or deployment time', () => {
  const before = buildDocsSitemap(documents);
  assert.deepEqual(buildDocsSitemap([...documents].reverse()), before);
  const after = buildDocsSitemap(
    documents.map((document) =>
      document.locale === 'ko'
        ? { ...document, updatedAt: '2026-10-18T03:45:00.000Z' }
        : document,
    ),
  );
  assert.notEqual(before.etag, after.etag);
  assert.ok(after.xml.includes('<lastmod>2026-10-15T00:00:00.000Z</lastmod>'));
  assert.ok(after.xml.includes('<lastmod>2026-10-16T01:23:45.000Z</lastmod>'));
  assert.throws(() => buildDocsSitemap([...documents, documents[0]]), /Duplicate/);
  assert.throws(
    () => buildDocsSitemap([{ ...documents[0], updatedAt: 'not a date' }]),
    /Invalid/,
  );
});

test('public XML supports GET/HEAD/ETag revalidation without locale or cookies', async () => {
  const sitemap = buildDocsSitemap(documents);
  for (const locale of ['en', 'ja', 'ko']) {
    const request = new Request('https://www.boutlet.io/docs/sitemap.xml?ignored=1', {
      headers: {
        Cookie: `language=${locale}; user-session=private`,
        'Accept-Language': locale,
      },
    });
    const response = docsSitemapResponse(request, sitemap);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), sitemap.xml);
    assert.equal(response.headers.get('Content-Type'), 'application/xml; charset=utf-8');
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(response.headers.get('Vary'), null);
    assert.equal(response.headers.get('ETag'), sitemap.etag);
    assert.equal(response.headers.get('Last-Modified'), null);
    assert.match(response.headers.get('Cache-Control')!, /^public,/);
  }
  const response = (method: string, headers: HeadersInit = {}) =>
    docsSitemapResponse(
      new Request('https://www.boutlet.io/docs/sitemap.xml', { method, headers }),
      sitemap,
    );
  assert.equal(await response('HEAD').text(), '');
  for (const headers of [
    { 'If-None-Match': sitemap.etag },
    { 'If-None-Match': `"other", W/${sitemap.etag}` },
    { 'If-None-Match': '*' },
  ]) {
    const unchanged = response('GET', headers);
    assert.equal(unchanged.status, 304);
    assert.equal(await unchanged.text(), '');
  }
  assert.equal(
    response('GET', {
      'If-None-Match': '"changed"',
      'If-Modified-Since': 'Sat, 17 Oct 2026 02:34:56 GMT',
    }).status,
    200,
    'If-None-Match takes precedence',
  );
  assert.equal(response('POST').status, 405);
});

test('added or removed translations invalidate ETag even if the latest document date is unchanged or older', async () => {
  const before = buildDocsSitemap(documents);
  const after = buildDocsSitemap(documents.slice(0, 2));
  assert.notEqual(before.etag, after.etag);
  for (const headers of [
    { 'If-Modified-Since': 'Sat, 17 Oct 2026 02:34:56 GMT' },
    { 'If-None-Match': before.etag },
    {
      'If-None-Match': before.etag,
      'If-Modified-Since': 'Sat, 17 Oct 2026 02:34:56 GMT',
    },
  ]) {
    const response = docsSitemapResponse(
      new Request('https://www.boutlet.io/docs/sitemap.xml', { headers }),
      after,
    );
    assert.equal(response.status, 200);
    assert.equal(await response.text(), after.xml);
  }
});

function realResourceHandler() {
  let corpusReads = 0;
  let rootReads = 0;
  const routeSource = readFileSync(resolve('app/routes/docs/docs-sitemap.ts'), 'utf8');
  const module = { exports: {} as Record<string, any> };
  const mocks: Record<string, unknown> = {
    '~/.server/services/docs/docs-sitemap': { buildDocsSitemap, docsSitemapResponse },
    '~/.server/services/docs/docs.service': {
      listAllDocs: () => {
        corpusReads++;
        return documents;
      },
    },
  };
  const { outputText } = ts.transpileModule(routeSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected resource dependency ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  const forbidden = async () => {
    throw new Error('Sitemap must not load authentication or exchange rates');
  };
  const build = {
    entry: { module: { default: forbidden } },
    routes: {
      root: {
        id: 'root',
        path: '',
        module: {
          default: () => null,
          middleware: [
            createRequestMiddleware({
              readSession: forbidden,
              readUser: forbidden,
              loadLocale: forbidden,
            }),
          ],
          loader: () => {
            rootReads++;
            throw new Error('Personalized root loader must not run');
          },
        },
      },
      sitemap: {
        id: 'sitemap',
        parentId: 'root',
        path: 'docs/sitemap.xml',
        module: module.exports,
      },
    },
    assets: {
      routes: {},
      entry: { module: '/entry.js', imports: [] },
      url: '/manifest.js',
      version: 'test',
    },
    future: {},
    ssr: true,
    isSpaMode: false,
    prerender: [],
    routeDiscovery: { mode: 'initial', manifestPath: '/__manifest' },
    publicPath: '/',
    assetsBuildDirectory: 'build/client',
  } as unknown as ServerBuild;
  return {
    handle: createRequestHandler(build, 'test'),
    reads: () => ({ rootReads, corpusReads }),
  };
}

test('real resource route bypasses personalized root loading and caches only a metadata snapshot', async () => {
  const resource = realResourceHandler();
  for (const method of ['GET', 'HEAD']) {
    const response = await resource.handle(
      new Request('https://www.boutlet.io/docs/sitemap.xml', {
        method,
        headers: { Cookie: 'user-session=private; language=ko', 'Accept-Language': 'ja' },
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(
      await response.text(),
      method === 'HEAD' ? '' : buildDocsSitemap(documents).xml,
    );
  }
  assert.deepEqual(resource.reads(), { rootReads: 0, corpusReads: 1 });
});

test('framework, case and encoded aliases cannot run root loaders or publicly cache account data', async () => {
  const resource = realResourceHandler();
  for (const path of [
    '/docs/sitemap.xml/',
    '/docs/sitemap.xml.data?_routes=root',
    '/docs/sitemap.xml/_.data?_routes=root',
    '/docs/sitemap.xml.data',
    '/DOCS/SITEMAP.XML',
    '/DOCS/SITEMAP.XML.data?_routes=root',
    '/docs/Sitemap.xml/_.data?_routes=root',
    '/docs/%73itemap.xml.data?_routes=root',
    '/docs/sitemap%2Exml.data?_routes=root',
    '/%64ocs/sitemap.xml',
  ]) {
    const response = await resource.handle(
      new Request(`https://www.boutlet.io${path}`, {
        headers: { Cookie: 'user-session=private; language=ko' },
      }),
    );
    assert.equal(response.headers.get('Set-Cookie'), null);
    const body = await response.text();
    assert.doesNotMatch(body, /user-session|Personalized|description/);
    if (!new URL(`https://www.boutlet.io${path}`).pathname.endsWith('.data')) {
      assert.equal(response.status, 308);
      assert.equal(response.headers.get('Location'), '/docs/sitemap.xml');
    } else {
      assert.equal(
        response.status,
        202,
        'React Router serializes single-fetch redirects',
      );
      assert.match(body, /docs\/sitemap\.xml/);
    }
  }
  assert.deepEqual(resource.reads(), { rootReads: 0, corpusReads: 0 });
});
