import type { MetaDescriptor } from 'react-router';

import { BOUTLET_SITE_ORIGIN, DEFAULT_SEO_IMAGE_URL } from './constants';
import { resolveSitePageSeo } from './site-seo';

export type JsonLdNode = Record<string, unknown>;

export type PageJsonLdOptions = {
  url: string;
  name: string;
  description?: string;
  language?: string;
  type?: 'WebPage' | 'CollectionPage' | 'ProfilePage';
  mainEntity?: JsonLdNode;
  about?: JsonLdNode;
  nodes?: JsonLdNode[];
};

/** One graph per public page. Caller-owned nodes contain only public, rendered data. */
export function buildPageJsonLd({
  url,
  name,
  description,
  language,
  type = 'WebPage',
  mainEntity,
  about,
  nodes = [],
}: PageJsonLdOptions): JsonLdNode {
  const siteSeo = resolveSitePageSeo(url, language);
  const canonicalUrl = siteSeo?.canonicalUrl ?? new URL(url, BOUTLET_SITE_ORIGIN).href;
  const contentLanguage = siteSeo?.locale ?? language;
  const organizationId = `${BOUTLET_SITE_ORIGIN}/#organization`;
  const websiteId = `${BOUTLET_SITE_ORIGIN}/#website`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'Boutlet',
        url: BOUTLET_SITE_ORIGIN,
        logo: { '@type': 'ImageObject', url: DEFAULT_SEO_IMAGE_URL },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: BOUTLET_SITE_ORIGIN,
        name: 'Boutlet',
        publisher: { '@id': organizationId },
        inLanguage: ['en', 'ja', 'ko'],
      },
      {
        '@type': type,
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name,
        ...(description ? { description } : {}),
        ...(contentLanguage ? { inLanguage: contentLanguage } : {}),
        isPartOf: { '@id': websiteId },
        ...(mainEntity ? { mainEntity } : {}),
        ...(about ? { about } : {}),
      },
      ...nodes,
    ],
  };
}

/** Pass objects to React Router's Meta for safe serialization into the head. */
export function jsonLdMeta(graph: JsonLdNode | null | undefined): MetaDescriptor[] {
  return graph ? [{ 'script:ld+json': graph }] : [];
}
