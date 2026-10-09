import type { MetaDescriptor } from 'react-router';

import { BOUTLET_SITE_ORIGIN } from './constants';
import { BOUTLET_APPLICATION, isApplicationHomeUrl } from './mobile-app';
import { resolveSitePageSeo } from './site-seo';

export type JsonLdNode = Record<string, unknown>;

export type PageJsonLdOptions = {
  url: string;
  name: string;
  description?: string;
  language?: string;
  type?: 'WebPage' | 'CollectionPage' | 'ProfilePage';
  mainEntity?: JsonLdNode;
  about?: JsonLdNode | JsonLdNode[];
  nodes?: JsonLdNode[];
  /** Applications describe the public home, never a post or private route. */
  includeApplications?: boolean;
};

function buildApplicationNodes(description: string | undefined, organizationId: string) {
  const shared = {
    name: BOUTLET_APPLICATION.name,
    ...(description ? { description } : {}),
    applicationCategory: 'SocialNetworkingApplication',
    image: BOUTLET_APPLICATION.iconUrl,
    publisher: { '@id': organizationId },
  };
  return [
    {
      '@type': 'WebApplication',
      '@id': BOUTLET_APPLICATION.webApplicationId,
      ...shared,
      url: BOUTLET_SITE_ORIGIN,
      operatingSystem: 'Any',
      inLanguage: ['en', 'ja', 'ko'],
    },
    {
      '@type': 'MobileApplication',
      '@id': BOUTLET_APPLICATION.mobileApplicationId,
      ...shared,
      url: BOUTLET_APPLICATION.landingOrigin,
      operatingSystem: ['iOS', 'Android'],
      installUrl: [BOUTLET_APPLICATION.iosStoreUrl, BOUTLET_APPLICATION.androidStoreUrl],
    },
  ];
}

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
  includeApplications = false,
}: PageJsonLdOptions): JsonLdNode {
  const siteSeo = resolveSitePageSeo(url, language);
  const canonicalUrl = siteSeo?.canonicalUrl ?? new URL(url, BOUTLET_SITE_ORIGIN).href;
  const contentLanguage = siteSeo?.locale ?? language;
  const organizationId = `${BOUTLET_SITE_ORIGIN}/#organization`;
  const websiteId = `${BOUTLET_SITE_ORIGIN}/#website`;
  const applications =
    includeApplications && isApplicationHomeUrl(canonicalUrl)
      ? buildApplicationNodes(description, organizationId)
      : [];
  const applicationReferences = applications.map((node) => ({ '@id': node['@id'] }));
  const pageAbout = applications.length
    ? [
        ...(about ? (Array.isArray(about) ? about : [about]) : []),
        ...applicationReferences,
      ]
    : about;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'Boutlet',
        url: BOUTLET_SITE_ORIGIN,
        logo: { '@type': 'ImageObject', url: BOUTLET_APPLICATION.organizationLogoUrl },
        brand: { '@type': 'Brand', name: BOUTLET_APPLICATION.name },
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: 'support@boutlet.io',
        },
        sameAs: `${BOUTLET_APPLICATION.landingOrigin}/#organization`,
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: BOUTLET_SITE_ORIGIN,
        name: 'Boutlet',
        publisher: { '@id': organizationId },
        inLanguage: ['en', 'ja', 'ko'],
        ...(applications.length ? { about: applicationReferences } : {}),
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
        ...(pageAbout ? { about: pageAbout } : {}),
      },
      ...nodes,
      ...applications,
    ],
  };
}

/** Pass objects to React Router's Meta for safe serialization into the head. */
export function jsonLdMeta(graph: JsonLdNode | null | undefined): MetaDescriptor[] {
  return graph ? [{ 'script:ld+json': graph }] : [];
}
