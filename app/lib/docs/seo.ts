import { OG_LOCALES } from '~/common/config';
import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';
import { buildPageJsonLd, type JsonLdNode } from '~/lib/seo/json-ld';

import { DOCS_LOCALES, type DocsLocale } from './locales';
import { docsPath } from './paths';
import type { DocSummary } from './types';

export type DocsSeo = {
  canonicalUrl: string;
  alternateUrls: Array<{ hrefLang: string; href: string }>;
  ogLocale: string;
  ogAlternateLocales: string[];
  jsonLd: JsonLdNode;
};

const absolute = (locale: DocsLocale, slug: string) =>
  `${BOUTLET_SITE_ORIGIN}${docsPath(locale, slug)}`;

/** One public document cluster for HTML, structured data, raw Markdown and sitemap.
 * availableLanguages is derived from real files with the same document ID by the
 * server corpus; a UI language, cookie or fallback never creates a translated URL.
 */
export function buildDocsSeo(document: DocSummary): DocsSeo {
  const canonicalUrl = absolute(document.locale, document.slug);
  const languages = DOCS_LOCALES.map(({ code }) => code).filter((code) =>
    document.availableLanguages.includes(code),
  );
  const englishUrl = languages.includes('en') ? absolute('en', document.slug) : null;
  const alternateUrls = [
    ...languages.map((hrefLang) => ({
      hrefLang,
      href: absolute(hrefLang, document.slug),
    })),
    ...(englishUrl ? [{ hrefLang: 'x-default', href: englishUrl }] : []),
  ];
  const articleId = `${canonicalUrl}#article`;
  const translations = languages
    .filter((locale) => locale !== 'en')
    .map((locale) => ({
      '@type': 'TechArticle',
      '@id': `${absolute(locale, document.slug)}#article`,
      url: absolute(locale, document.slug),
      inLanguage: locale,
    }));
  const article: JsonLdNode = {
    '@type': 'TechArticle',
    '@id': articleId,
    url: canonicalUrl,
    headline: document.title,
    description: document.description,
    inLanguage: document.locale,
    mainEntityOfPage: { '@id': `${canonicalUrl}#webpage` },
    publisher: { '@id': `${BOUTLET_SITE_ORIGIN}/#organization` },
    author: { '@id': `${BOUTLET_SITE_ORIGIN}/#organization` },
    dateModified: document.updatedAt,
    ...(document.publishedAt ? { datePublished: document.publishedAt } : {}),
    ...(englishUrl && document.locale === 'en' && translations.length
      ? { workTranslation: translations }
      : {}),
    ...(englishUrl && document.locale !== 'en'
      ? {
          translationOfWork: {
            '@type': 'TechArticle',
            '@id': `${englishUrl}#article`,
            url: englishUrl,
            inLanguage: 'en',
          },
        }
      : {}),
  };
  // /docs and /docs/:lang redirect. Use only actual document URLs as ancestors;
  // overview has no higher document ancestor and therefore no BreadcrumbList.
  const breadcrumb =
    document.slug === 'overview'
      ? null
      : {
          '@type': 'BreadcrumbList',
          '@id': `${canonicalUrl}#breadcrumb`,
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Boutlet Docs',
              item: absolute(document.locale, 'overview'),
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: document.title,
              item: canonicalUrl,
            },
          ],
        };
  const jsonLd = buildPageJsonLd({
    url: canonicalUrl,
    name: document.title,
    description: document.description,
    language: document.locale,
    mainEntity: { '@id': articleId },
    nodes: [article, ...(breadcrumb ? [breadcrumb] : [])],
  });
  jsonLd['@graph'] = (jsonLd['@graph'] as JsonLdNode[]).map((node) =>
    node['@id'] === `${canonicalUrl}#webpage`
      ? {
          ...node,
          dateModified: document.updatedAt,
          ...(document.publishedAt ? { datePublished: document.publishedAt } : {}),
          ...(breadcrumb ? { breadcrumb: { '@id': breadcrumb['@id'] } } : {}),
        }
      : node,
  );
  return {
    canonicalUrl,
    alternateUrls,
    ogLocale: OG_LOCALES[document.locale],
    ogAlternateLocales: languages
      .filter((locale) => locale !== document.locale)
      .map((locale) => OG_LOCALES[locale]),
    jsonLd,
  };
}

/** UTC calendar dates avoid SSR/client timezone drift; no request-time date is made up. */
export function formatDocsUpdatedAt(value: string, locale: DocsLocale): string {
  return new Intl.DateTimeFormat({ en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' }[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
}
