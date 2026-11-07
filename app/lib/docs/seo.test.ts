import assert from 'node:assert/strict';
import test from 'node:test';

import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';
import type { JsonLdNode } from '~/lib/seo/json-ld';

import { DOCS_LOCALES, type DocsLocale } from './locales';
import { buildDocsSeo, formatDocsUpdatedAt } from './seo';
import type { DocSummary } from './types';

const updatedAt = '2026-10-15T23:59:00.000Z';
function document(locale: DocsLocale, changes: Partial<DocSummary> = {}): DocSummary {
  return {
    id: 'first-post',
    locale,
    slug: 'guides/first-post',
    title: 'First post',
    description: 'Create your first public post.',
    section: 'guides',
    order: 10,
    aliases: [],
    availableLanguages: ['ko', 'en', 'ja'],
    updatedAt,
    ...changes,
  };
}
const nodes = (seo: ReturnType<typeof buildDocsSeo>) =>
  seo.jsonLd['@graph'] as JsonLdNode[];
const node = (seo: ReturnType<typeof buildDocsSeo>, type: string) =>
  nodes(seo).find((value) => value['@type'] === type)!;
const path = (locale: string) =>
  `${BOUTLET_SITE_ORIGIN}/docs/${locale}/guides/first-post`;

test('every actual docs translation is self canonical and emits the same ordered real-language cluster', () => {
  const expected = ['en', 'ja', 'ko'].map((hrefLang) => ({
    hrefLang,
    href: path(hrefLang),
  }));
  expected.push({ hrefLang: 'x-default', href: path('en') });
  for (const { code } of DOCS_LOCALES) {
    const seo = buildDocsSeo(document(code));
    assert.equal(seo.canonicalUrl, path(code));
    assert.deepEqual(seo.alternateUrls, expected);
    assert.equal(node(seo, 'WebPage').url, seo.canonicalUrl);
    assert.equal(node(seo, 'WebPage')['@id'], `${seo.canonicalUrl}#webpage`);
    assert.deepEqual(node(seo, 'WebPage').mainEntity, {
      '@id': `${seo.canonicalUrl}#article`,
    });
    const article = node(seo, 'TechArticle');
    assert.equal(article.url, seo.canonicalUrl);
    assert.equal(article['@id'], `${seo.canonicalUrl}#article`);
    assert.equal(article.inLanguage, code);
    assert.deepEqual(article.mainEntityOfPage, { '@id': `${seo.canonicalUrl}#webpage` });
    assert.deepEqual(article.publisher, {
      '@id': `${BOUTLET_SITE_ORIGIN}/#organization`,
    });
    assert.deepEqual(article.author, article.publisher);
    assert.equal(article.dateModified, updatedAt);
    assert.equal(node(seo, 'WebPage').dateModified, updatedAt);
    assert.equal(
      article.datePublished,
      undefined,
      'publication dates need actual metadata',
    );
    assert.equal(node(seo, 'WebPage').datePublished, undefined);
    assert.ok(!seo.ogAlternateLocales.includes(seo.ogLocale));
  }
});

test('translation relationships reference the original English article and only real translated works', () => {
  const english = node(buildDocsSeo(document('en')), 'TechArticle');
  assert.equal(english.translationOfWork, undefined);
  assert.deepEqual(
    english.workTranslation,
    ['ja', 'ko'].map((locale) => ({
      '@type': 'TechArticle',
      '@id': `${path(locale)}#article`,
      url: path(locale),
      inLanguage: locale,
    })),
  );
  const translated = node(buildDocsSeo(document('ko')), 'TechArticle');
  assert.deepEqual(translated.translationOfWork, {
    '@type': 'TechArticle',
    '@id': `${path('en')}#article`,
    url: path('en'),
    inLanguage: 'en',
  });
  assert.equal(translated.workTranslation, undefined);
  const single = buildDocsSeo(document('en', { availableLanguages: ['en'] }));
  assert.deepEqual(single.alternateUrls, [
    { hrefLang: 'en', href: path('en') },
    { hrefLang: 'x-default', href: path('en') },
  ]);
  assert.deepEqual(single.ogAlternateLocales, []);
  assert.equal(node(single, 'TechArticle').workTranslation, undefined);
  assert.equal(node(single, 'TechArticle').translationOfWork, undefined);
});

test('missing translations never create alternate or OG references and each metadata date stays local to its document', () => {
  const seo = buildDocsSeo(
    document('ko', {
      availableLanguages: ['en', 'ko'],
      publishedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  assert.deepEqual(
    seo.alternateUrls.map(({ hrefLang }) => hrefLang),
    ['en', 'ko', 'x-default'],
  );
  assert.equal(seo.ogLocale, 'ko_KR');
  assert.deepEqual(seo.ogAlternateLocales, ['en_US']);
  assert.equal(node(seo, 'TechArticle').datePublished, '2026-10-01T00:00:00.000Z');
  assert.equal(node(seo, 'WebPage').datePublished, '2026-10-01T00:00:00.000Z');
  assert.equal(
    node(
      buildDocsSeo(document('ja', { updatedAt: '2026-11-01T00:00:00.000Z' })),
      'TechArticle',
    ).dateModified,
    '2026-11-01T00:00:00.000Z',
  );
  assert.doesNotMatch(JSON.stringify(seo), /\/docs\/ja\//);
});

test('breadcrumbs use existing canonical overview and document URLs without redirecting index or fabricated section routes', () => {
  const seo = buildDocsSeo(document('ko'));
  const breadcrumb = node(seo, 'BreadcrumbList');
  assert.deepEqual(breadcrumb.itemListElement, [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Boutlet Docs',
      item: `${BOUTLET_SITE_ORIGIN}/docs/ko/overview`,
    },
    { '@type': 'ListItem', position: 2, name: 'First post', item: path('ko') },
  ]);
  assert.deepEqual(node(seo, 'WebPage').breadcrumb, {
    '@id': `${path('ko')}#breadcrumb`,
  });
  const overview = buildDocsSeo(document('ko', { id: 'overview', slug: 'overview' }));
  assert.equal(node(overview, 'BreadcrumbList'), undefined);
  assert.equal(node(overview, 'WebPage').breadcrumb, undefined);
});

test('localized update dates remain deterministic across server and client time zones', () => {
  const original = process.env.TZ;
  try {
    for (const locale of ['en', 'ja', 'ko'] as const) {
      process.env.TZ = 'Pacific/Honolulu';
      const server = formatDocsUpdatedAt(updatedAt, locale);
      process.env.TZ = 'Asia/Tokyo';
      assert.equal(formatDocsUpdatedAt(updatedAt, locale), server);
      assert.match(server, /15/);
      assert.doesNotMatch(server, /16/);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});
