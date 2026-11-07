import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data, redirect } from 'react-router';
import ts from 'typescript';

import type { DocsLocale } from '~/lib/docs/locales';
import * as locales from '~/lib/docs/locales';
import * as paths from '~/lib/docs/paths';
import * as seo from '~/lib/docs/seo';
import type { CompiledDoc } from '~/lib/docs/types';

import { getDocsCopy } from './docs-copy';

const origin = 'https://www.boutlet.io';

function makeDocument(locale: DocsLocale, slug = 'overview'): CompiledDoc {
  return {
    id: slug,
    locale,
    slug,
    title: `${locale} title`,
    description: `${locale} description`,
    section: 'start',
    order: 10,
    aliases: [`${locale} alias`],
    availableLanguages: ['en', 'ja', 'ko'],
    updatedAt: '2026-10-15T00:00:00.000Z',
    html: `<h1>${locale} title</h1><p>${locale} unique HTML content</p>`,
    markdown: `# ${locale} title\n\n${locale} unique Markdown source\n`,
    toc: [{ id: 'participate', title: `${locale} participation`, depth: 2 }],
  };
}

function fixture(preferredLanguage: unknown = 'en') {
  const documents = new Map(
    locales.DOCS_LOCALES.map(({ code }) => [`${code}/overview`, makeDocument(code)]),
  );
  const calls = {
    contexts: [] as unknown[],
    get: [] as [DocsLocale, string][],
    list: [] as DocsLocale[],
    search: [] as [DocsLocale, string][],
  };
  const searchResult = [{ href: '/docs/ko/overview#participate', title: '참여하기' }];
  const mocks: Record<string, unknown> = {
    'node:crypto': crypto,
    'react-router': { data, redirect },
    '~/.server/lib/request-context': {
      getRequestContext: (context: unknown) => {
        calls.contexts.push(context);
        return { getLanguage: () => preferredLanguage };
      },
    },
    '~/.server/services/docs/docs.service': {
      getDoc: (locale: DocsLocale, slug: string) => {
        calls.get.push([locale, slug]);
        return documents.get(`${locale}/${slug}`) ?? null;
      },
      listDocs: (locale: DocsLocale) => {
        calls.list.push(locale);
        return [...documents.values()]
          .filter((document) => document.locale === locale)
          .map(({ html: _html, markdown: _markdown, toc: _toc, ...summary }) => summary);
      },
      searchDocs: (locale: DocsLocale, query: string) => {
        calls.search.push([locale, query]);
        return searchResult;
      },
    },
    '~/lib/docs/locales': locales,
    '~/lib/docs/paths': paths,
    '~/lib/docs/seo': seo,
    './docs-copy': { getDocsCopy },
  };
  const source = readFileSync(new URL('./docs.controller.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return { loaders: module.exports, documents, calls, searchResult };
}

function args(
  locale = 'en',
  slug = 'overview',
  pathname = `/docs/${locale}/${slug}`,
  init?: RequestInit,
) {
  return {
    params: { lang: locale, '*': slug },
    context: { fixture: 'trusted request context' },
    request: new Request(`${origin}${pathname}`, init),
    url: new URL(`${origin}${pathname}`),
  };
}

function isNotFound(error: unknown) {
  assert.ok(error instanceof Response);
  assert.equal(error.status, 404);
  return true;
}

test('client .data navigation uses normalized URL and returns content without redirect loops', () => {
  const f = fixture();
  const input = args('ko');
  input.request = new Request(
    `${origin}/docs/ko/overview.data?_routes=routes/docs/docs-page`,
  );
  const result = f.loaders.docsDocumentLoader(input);
  assert.equal(result.data.document.locale, 'ko');
  assert.equal(result.data.canonicalUrl, `${origin}/docs/ko/overview`);
  assert.ok(!(result instanceof Response));
});

test('entry redirect resolves the request language privately and varies by language settings', () => {
  for (const [preference, locale] of [
    ['ko-KR', 'ko'],
    ['JA_jp', 'ja'],
    ['en', 'en'],
    ['fr', 'en'],
    [undefined, 'en'],
  ] as const) {
    const f = fixture(preference);
    const input = args();
    const response = f.loaders.docsEntryLoader(input);

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), `/docs/${locale}/overview`);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('Vary'), 'Cookie, Accept-Language');
    assert.deepEqual(f.calls.contexts, [input.context]);
    assert.deepEqual(f.calls.get, []);
  }
});

test('locale index permanently redirects to the canonical overview and retains query settings', () => {
  const f = fixture('en');
  const response = f.loaders.docsIndexLoader(
    args('ja', '', '/docs/ja?from=ko&query=value'),
  );
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('Location'), '/docs/ja/overview?from=ko&query=value');
  assert.deepEqual(f.calls.contexts, []);
});

test('layout serializes only the selected language navigation and UI dictionary', () => {
  const f = fixture('en');
  const result = f.loaders.docsLayoutLoader(args('ko'));

  assert.equal(result.data.locale, 'ko');
  assert.deepEqual(result.data.copy, getDocsCopy('ko'));
  assert.deepEqual(result.data.languages, locales.DOCS_LOCALES);
  assert.equal(result.data.documents.length, 1);
  assert.equal(result.data.documents[0].locale, 'ko');
  assert.deepEqual(f.calls.list, ['ko']);
  assert.equal(
    new Headers(result.init.headers).get('Cache-Control'),
    'private, no-store',
  );
  const serialized = JSON.stringify(result.data);
  for (const hidden of [
    'en description',
    'ja description',
    'Search the documentation',
    'unique Markdown source',
    'unique HTML content',
  ]) {
    assert.ok(
      !serialized.includes(hidden),
      `${hidden} must not enter the layout payload`,
    );
  }
});

test('document payload contains requested SSR HTML and translation URLs without raw sources or the corpus', () => {
  const f = fixture('en');
  const result = f.loaders.docsDocumentLoader(args('ko'));

  assert.equal(result.data.document.html, f.documents.get('ko/overview')!.html);
  assert.equal(result.data.canonicalUrl, `${origin}/docs/ko/overview`);
  assert.deepEqual(result.data.alternateUrls, [
    { hrefLang: 'en', href: `${origin}/docs/en/overview` },
    { hrefLang: 'ja', href: `${origin}/docs/ja/overview` },
    { hrefLang: 'ko', href: `${origin}/docs/ko/overview` },
    { hrefLang: 'x-default', href: `${origin}/docs/en/overview` },
  ]);
  assert.equal(
    new Headers(result.init.headers).get('Cache-Control'),
    'private, no-store',
  );
  assert.deepEqual(f.calls.get, [['ko', 'overview']]);
  assert.deepEqual(f.calls.list, []);
  assert.deepEqual(f.calls.search, []);
  assert.ok(!Object.hasOwn(result.data.document, 'markdown'));
  assert.deepEqual(Object.keys(result.data).sort(), [
    'alternateUrls',
    'canonicalUrl',
    'document',
    'jsonLd',
    'ogAlternateLocales',
    'ogLocale',
  ]);
  const serialized = JSON.stringify(result.data);
  for (const hidden of [
    'unique Markdown source',
    'en unique HTML content',
    'ja unique HTML content',
  ]) {
    assert.ok(!serialized.includes(hidden), `${hidden} must stay on the server`);
  }
});

test('missing translations redirect to an existing English document with its actual language in the URL', () => {
  const f = fixture();
  f.documents.set('en/guides/first-post', makeDocument('en', 'guides/first-post'));
  const response = f.loaders.docsDocumentLoader(args('ja', 'guides/first-post'));

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('Location'), '/docs/en/guides/first-post?from=ja');
  assert.deepEqual(f.calls.get, [
    ['ja', 'guides/first-post'],
    ['en', 'guides/first-post'],
  ]);
});

test('unknown documents return a private 404 instead of a fabricated English fallback', () => {
  const f = fixture();
  assert.throws(
    () => f.loaders.docsDocumentLoader(args('ko', 'not-published')),
    (error) => {
      isNotFound(error);
      assert.equal((error as Response).headers.get('Cache-Control'), 'private, no-store');
      return true;
    },
  );
  assert.deepEqual(f.calls.get, [
    ['ko', 'not-published'],
    ['en', 'not-published'],
  ]);
});

test('HTML and Markdown aliases redirect to canonical document paths', () => {
  const f = fixture();
  f.documents.set('en/alias', makeDocument('en'));

  const page = f.loaders.docsDocumentLoader(args('en', 'alias'));
  assert.equal(page.status, 308);
  assert.equal(page.headers.get('Location'), '/docs/en/overview');
  const markdown = f.loaders.docsMarkdownLoader(
    args('en', 'alias.md', '/docs/en/raw/alias.md'),
  );
  assert.equal(markdown.status, 308);
  assert.equal(markdown.headers.get('Location'), '/docs/en/raw/overview.md');
});

test('Markdown response serves the exact source with language, canonical URL and a content-derived validator', async () => {
  const f = fixture();
  const response = f.loaders.docsMarkdownLoader(
    args('ja', 'overview.md', '/docs/ja/raw/overview.md'),
  );
  const markdown = f.documents.get('ja/overview')!.markdown;

  assert.equal(response.status, 200);
  assert.equal(await response.text(), markdown);
  assert.equal(response.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
  assert.equal(response.headers.get('Content-Language'), 'ja');
  assert.equal(
    response.headers.get('Cache-Control'),
    'public, max-age=0, must-revalidate',
  );
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(
    response.headers.get('Link'),
    `<${origin}/docs/ja/overview>; rel="canonical"`,
  );
  assert.equal(
    response.headers.get('ETag'),
    `"${crypto.createHash('sha256').update(markdown).digest('hex')}"`,
  );
  assert.deepEqual(f.calls.get, [['ja', 'overview']]);
});

test('Markdown conditional GET accepts weak, strong, list and wildcard ETags without response bodies', async () => {
  const f = fixture();
  const input = () => args('en', 'overview.md', '/docs/en/raw/overview.md');
  const etag = f.loaders.docsMarkdownLoader(input()).headers.get('ETag');

  for (const value of [etag, `W/${etag}`, `"old", W/${etag}`, '*']) {
    const response = f.loaders.docsMarkdownLoader(
      args('en', 'overview.md', '/docs/en/raw/overview.md', {
        headers: { 'If-None-Match': value },
      }),
    );
    assert.equal(response.status, 304, value);
    assert.equal(await response.text(), '');
    assert.equal(response.headers.get('ETag'), etag);
  }

  const changed = f.loaders.docsMarkdownLoader(
    args('en', 'overview.md', '/docs/en/raw/overview.md', {
      headers: { 'If-None-Match': '"old"' },
    }),
  );
  assert.equal(changed.status, 200);
  assert.equal(await changed.text(), f.documents.get('en/overview')!.markdown);
});

test('Markdown HEAD keeps GET metadata while omitting its source body', async () => {
  const f = fixture();
  const get = f.loaders.docsMarkdownLoader(
    args('ko', 'overview.md', '/docs/ko/raw/overview.md'),
  );
  const head = f.loaders.docsMarkdownLoader(
    args('ko', 'overview.md', '/docs/ko/raw/overview.md', { method: 'HEAD' }),
  );

  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.deepEqual([...head.headers], [...get.headers]);
});

test('Markdown rejects missing sources and non-Markdown requests without serving another language', () => {
  for (const [slug, lookups] of [
    ['overview', []],
    ['missing.md', [['ja', 'missing']]],
  ] as const) {
    const f = fixture();
    assert.throws(
      () => f.loaders.docsMarkdownLoader(args('ja', slug, `/docs/ja/raw/${slug}`)),
      isNotFound,
    );
    assert.deepEqual(f.calls.get, lookups);
  }
});

test('unsupported locales fail before any document, copy or search work starts', () => {
  const f = fixture();
  for (const name of [
    'docsIndexLoader',
    'docsLayoutLoader',
    'docsDocumentLoader',
    'docsSearchLoader',
    'docsMarkdownLoader',
  ]) {
    assert.throws(() => f.loaders[name](args('fr')), isNotFound);
  }
  assert.deepEqual(f.calls.get, []);
  assert.deepEqual(f.calls.list, []);
  assert.deepEqual(f.calls.search, []);
});

test('search trims and limits the query while querying only the URL language', () => {
  const f = fixture('en');
  const input = args('ko', '', '/docs/ko/search?q=%20%20%EC%B0%B8%EC%97%AC%20%20');
  const result = f.loaders.docsSearchLoader(input);

  assert.equal(result.data.locale, 'ko');
  assert.equal(result.data.query, '참여');
  assert.strictEqual(result.data.results, f.searchResult);
  assert.equal(
    new Headers(result.init.headers).get('Cache-Control'),
    'private, no-store',
  );
  assert.deepEqual(f.calls.search, [['ko', '참여']]);
  assert.deepEqual(f.calls.contexts, []);
  assert.deepEqual(f.calls.list, []);
  assert.deepEqual(f.calls.get, []);

  const longQuery = 'a'.repeat(200);
  f.loaders.docsSearchLoader(args('ja', '', `/docs/ja/search?q=${longQuery}`));
  assert.deepEqual(f.calls.search[1], ['ja', 'a'.repeat(160)]);
});

test('empty search stays empty and does not substitute other-language results', () => {
  const f = fixture();
  for (const query of ['', '?q=%20%20']) {
    const result = f.loaders.docsSearchLoader(args('ja', '', `/docs/ja/search${query}`));
    assert.equal(result.data.query, '');
    assert.deepEqual(result.data.results, []);
  }
  assert.deepEqual(f.calls.search, []);

  f.searchResult.splice(0);
  const noMatch = f.loaders.docsSearchLoader(args('ja', '', '/docs/ja/search?q=unknown'));
  assert.deepEqual(noMatch.data.results, []);
  assert.deepEqual(f.calls.search, [['ja', 'unknown']]);
});

test('all permanent document and raw aliases preserve query parameters and normalize directly to the real slug', () => {
  const f = fixture();
  f.documents.set('en/old/path', makeDocument('en', 'guides/first-post'));
  const page = f.loaders.docsDocumentLoader(
    args('en', 'old/path', '/docs/en/old/path?from=ko&highlight=one%20two'),
  );
  assert.equal(page.status, 308);
  assert.equal(
    page.headers.get('Location'),
    '/docs/en/guides/first-post?from=ko&highlight=one%20two',
  );
  const raw = f.loaders.docsMarkdownLoader(
    args('en', 'old/path.md', '/docs/en/raw/old/path.md?download=1&from=ja'),
  );
  assert.equal(raw.status, 308);
  assert.equal(
    raw.headers.get('Location'),
    '/docs/en/raw/guides/first-post.md?download=1&from=ja',
  );
  const fallback = f.loaders.docsDocumentLoader(
    args('ko', 'old/path', '/docs/ko/old/path?highlight=one&from=ja'),
  );
  assert.equal(fallback.status, 302);
  assert.equal(
    fallback.headers.get('Location'),
    '/docs/en/guides/first-post?highlight=one&from=ko',
  );
});

test('raw Last-Modified and canonical follow the same per-language document metadata as HTML JSON-LD', async () => {
  const f = fixture();
  const japanese = f.documents.get('ja/overview')!;
  japanese.updatedAt = '2026-10-16T23:59:30.000Z';
  const page = f.loaders.docsDocumentLoader(args('ja'));
  const raw = f.loaders.docsMarkdownLoader(
    args('ja', 'overview.md', '/docs/ja/raw/overview.md'),
  );
  assert.equal(
    raw.headers.get('Last-Modified'),
    new Date(japanese.updatedAt).toUTCString(),
  );
  assert.equal(raw.headers.get('Link'), `<${page.data.canonicalUrl}>; rel="canonical"`);
  const article = page.data.jsonLd['@graph'].find(
    (node: any) => node['@type'] === 'TechArticle',
  );
  assert.equal(article.dateModified, japanese.updatedAt);
  const cached = f.loaders.docsMarkdownLoader(
    args('ja', 'overview.md', '/docs/ja/raw/overview.md', {
      headers: { 'If-None-Match': raw.headers.get('ETag')! },
    }),
  );
  assert.equal(cached.status, 304);
  assert.equal(await cached.text(), '');
  assert.equal(cached.headers.get('Last-Modified'), raw.headers.get('Last-Modified'));
  assert.equal(cached.headers.get('Link'), raw.headers.get('Link'));
});

test('existing document and Markdown trailing slashes redirect once while unknown paths remain 404', () => {
  const f = fixture();
  const page = f.loaders.docsDocumentLoader(
    args('ko', 'overview/', '/docs/ko/overview/?from=ja'),
  );
  assert.equal(page.status, 308);
  assert.equal(page.headers.get('Location'), '/docs/ko/overview?from=ja');
  const raw = f.loaders.docsMarkdownLoader(
    args('ja', 'overview.md/', '/docs/ja/raw/overview.md/?download=1'),
  );
  assert.equal(raw.status, 308);
  assert.equal(raw.headers.get('Location'), '/docs/ja/raw/overview.md?download=1');
  assert.throws(
    () => f.loaders.docsDocumentLoader(args('ja', 'missing/', '/docs/ja/missing/')),
    isNotFound,
  );
  assert.throws(
    () =>
      f.loaders.docsMarkdownLoader(args('ja', 'missing.md/', '/docs/ja/raw/missing.md/')),
    isNotFound,
  );
});
